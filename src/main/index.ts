import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app, type BrowserWindow, dialog, nativeTheme, safeStorage, shell } from 'electron';
import { API_STREAMS } from '@shared/api';
import type { HarnessEvent } from '@shared/events';
import { activeRequest, applyEvent, buildRoom } from '@shared/room-state';
import { withProject } from '@shared/settings';
import {
  createAntigravityConnector,
  createClaudeConnector,
  createCodexConnector,
  createDemoTeam,
  createTextApiConnector,
  runLockTest,
} from './connectors';
import { SECRET_GLOBS } from './gate/policy';
import { createProjectFolder, whyNotProject } from './gate/project-folder';
import type { Connector } from './connectors/connector';
import { createHarness } from './harness/harness';
import { historyCopy } from './history-copy';
import { type ApiHandlers, serveApi } from './ipc';
import { createKeepAwake } from './keep-awake';
import { checkPage } from './page-check';
import { openSetup } from './open-setup';
import { forgetPictures, pagePicture } from './page-picture';
import { resultFolder, resultPage } from './result-page';
import { savePicture, wasPasted } from './save-picture';
import { notify } from './notify';
import { gitProgram } from './platform/find-program';
import { createCheckpointStore } from './store/checkpoints';
import { dataFolder, OLD_NAME } from './store/data-folder';
import { openEventLog } from './store/event-log';
import { openSecretStore } from './store/secret-store';
import { openSettingsStore } from './store/settings-store';
import { createTeam } from './team/team';
import { askBeforeClosing, openWindow } from './window';

/** Creates every part and connects them. This is the only file that knows them all. */

const APP_ID = 'com.tablemates.app';
const demo = process.argv.includes('--demo');
const HEALTH_MAX_AGE_MS = 10 * 60_000;
const FOCUS_CHECK_AGE_MS = 10_000;
const QUIT_TIMEOUT_MS = 5_000;

app.setPath('userData', process.env.TABLEMATES_DATA ?? dataFolder(app.getPath('appData'), demo));

// Windows shows notifications only for an app it can name.
app.setAppUserModelId(APP_ID);

// No window needs the internet. Without this, a page that is being checked could still look up a web address.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND, EXCLUDE localhost');

if (app.requestSingleInstanceLock()) {
  app.whenReady().then(start).catch(showStartError);
} else {
  if (app.getPath('userData').endsWith(OLD_NAME)) dialog.showErrorBox('Close AI Harness first', 'Tablemates is its new version, and takes over your history. Close AI Harness, then open Tablemates again.');
  app.quit();
}

function showStartError(error: unknown): void {
  console.error(error);
  dialog.showErrorBox('Tablemates could not start', `${String(error)}\n\nIts files are in ${app.getPath('userData')}`);
  app.exit(1);
}

function start(): void {
  const dataPath = (...parts: string[]) => join(app.getPath('userData'), ...parts);
  let window: BrowserWindow | undefined;

  const log = openEventLog(dataPath('history.db'));
  const settings = openSettingsStore(dataPath('settings.json'));
  const secrets = openSecretStore(dataPath('keys.json'), {
    encrypt: (text) => safeStorage.encryptString(text).toString('base64'),
    decrypt: (text) => safeStorage.decryptString(Buffer.from(text, 'base64')),
  });

  let room = buildRoom(log.all());
  const isWorking = () => activeRequest(room) !== undefined;
  const keepAwake = createKeepAwake();
  const push = (channel: string, value: unknown) => {
    if (window && !window.isDestroyed()) window.webContents.send(channel, value);
  };
  const emit = (event: HarnessEvent) => {
    // The window gets the full event, the history a copy without secrets.
    const record = { ...log.append(historyCopy(event)), event };
    room = applyEvent(room, record);
    keepAwake(room);
    if (event.type === 'request.finished' || event.type === 'checkpoint.undone') forgetPictures();
    push(API_STREAMS.onEvent, record);
    if (event.type === 'request.finished') testNewLocks();
    if (settings.get().notifications) notify(event, window, (id) => team.connector(id)?.profile.name ?? 'An AI');
  };

  const agentDir = (id: string) => dataPath('agents', id, 'work');
  const { connectors, executor } = demo ? createDemoTeam() : createRealTeam(agentDir);

  const lockTests = createLockTests(agentDir);
  const team = createTeam({
    builtIn: connectors,
    createCustom: (agent) => createTextApiConnector({ agent, getKey: () => secrets.get(agent.id) }),
    settings,
    secrets,
    lockTest: lockTests.run,
    trusted: demo,
    onChange: () => push(API_STREAMS.onAgents, team.list()),
  });

  const harness = createHarness({
    emit,
    getRoom: () => room,
    getSettings: settings.get,
    getAgents: team.list,
    getConnector: team.connector,
    executor,
    checkpoints: createCheckpointStore(dataPath('checkpoints'), gitProgram, SECRET_GLOBS),
    checkPage,
    wasPasted,
    onLockBroken: team.breakLock,
  });

  // The page and the window frame follow this by themselves.
  nativeTheme.themeSource = settings.get().theme;

  const updateSettings: typeof settings.update = (change) => {
    const updated = settings.update(change);
    nativeTheme.themeSource = updated.theme;
    push(API_STREAMS.onSettings, updated);
    return updated;
  };

  /** Checks every AI, and tests the locks that are new. The tests use the user's plans, so they wait for the first project. */
  const prepareTeam = async (maxAgeMs?: number): Promise<void> => {
    await team.refresh(maxAgeMs);
    testNewLocks();
  };

  const testNewLocks = (): void => {
    if (settings.get().projectDir && !isWorking()) void team.testNewLocks();
  };

  const openedProject = (): string => {
    const { projectDir } = settings.get();
    if (!projectDir) throw new Error('Choose a project folder first.');
    return projectDir;
  };

  const openProject = (folder: string): void => {
    if (isWorking()) throw new Error('Wait until the team is done, or stop it, before you change the project.');
    const problem = whyNotProject(folder, { home: app.getPath('home'), data: app.getPath('userData') });
    if (problem) throw new Error(problem);
    updateSettings((s) => withProject(s, folder));
    testNewLocks();
  };

  const handlers: ApiHandlers = {
    getSnapshot: async () => ({ records: log.all(), settings: settings.get(), agents: team.list(), demo }),
    send: async (text) => {
      const { projectDir } = settings.get();
      // A program that updated itself since the last check has to pass the lock test again. The others can start without it.
      await team.refresh(HEALTH_MAX_AGE_MS);
      void team.testNewLocks();
      if (settings.get().projectDir !== projectDir) throw new Error('The project changed before the message was sent. Send it again.');
      await harness.send(String(text));
    },
    stop: () => harness.stop(),
    answerQuestion: async (id, answer) => harness.answerQuestion(String(id), String(answer)),
    resolveApproval: async (id, answer) => harness.resolveApproval(String(id), answer === 'yes' || answer === 'again' ? answer : 'no'),
    undo: (id) => harness.undo(String(id)),
    chooseProject: async (recent) => {
      if (recent !== undefined) {
        // Only a folder that was chosen here before. The window cannot name any other.
        if (!settings.get().recentProjects.includes(recent)) throw new Error('Choose the folder again.');
        if (!existsSync(recent)) throw new Error('That folder was not found. It may have been moved or deleted.');
        return openProject(recent);
      }
      const choice = window && (await dialog.showOpenDialog(window, { title: 'Choose the project folder', properties: ['openDirectory', 'createDirectory'] }));
      const folder = choice?.filePaths[0];
      if (!folder) return;
      openProject(folder);
    },
    createProject: async () => openProject(createProjectFolder(join(app.getPath('documents'), 'Tablemates'))),
    savePicture: async (projectDir, data) => {
      if (projectDir !== openedProject()) throw new Error('The picture was not added, because another project was opened.');
      return savePicture(projectDir, data);
    },
    showProject: async () => {
      const problem = await shell.openPath(openedProject());
      if (problem) throw new Error(problem);
    },
    openResult: async (taskId, file) => {
      const problem = await shell.openPath(resultPage(room, String(taskId), String(file)));
      if (problem) throw new Error(problem);
    },
    pagePicture: async (taskId, file) => pagePicture(resultFolder(room, String(taskId), String(file)), String(file)),
    changedLines: (taskId, file) => harness.changedLines(String(taskId), String(file)),
    saveSettings: async ({ notes, models, roles, limits, notifications, textSize, theme }) => {
      updateSettings((s) => ({
        ...s,
        notes: notes ?? s.notes,
        models: models ?? s.models,
        roles: roles ?? s.roles,
        limits: limits ?? s.limits,
        notifications: notifications ?? s.notifications,
        textSize: textSize ?? s.textSize,
        theme: theme ?? s.theme,
      }));
      // Another model has to pass the lock test again.
      if (models) {
        push(API_STREAMS.onAgents, team.list());
        testNewLocks();
      }
    },
    openSetup: async () => openSetup(),
    runLockTest: (id) => team.runLockTest(id),
    addCustomAgent: async (agent) => {
      await team.addCustom(agent);
      push(API_STREAMS.onSettings, settings.get());
    },
    updateCustomAgent: async (id, agent) => {
      await team.updateCustom(id, agent);
      push(API_STREAMS.onSettings, settings.get());
    },
    removeCustomAgent: async (id) => {
      team.removeCustom(id);
      push(API_STREAMS.onSettings, settings.get());
    },
  };

  harness.recover();
  serveApi(handlers, () => window);
  window = openWindow();
  askBeforeClosing(window, isWorking);
  void prepareTeam();

  // You may have signed in or installed something meanwhile.
  window.on('focus', () => {
    if (!isWorking() && team.list().some((a) => a.health.state !== 'ready')) void prepareTeam(FOCUS_CHECK_AGE_MS);
  });
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  // Not 'window-all-closed': a page that is being checked has a window too, out of sight.
  window.on('closed', () => {
    window = undefined;
    app.quit();
  });
  stopWorkBeforeQuit(async () => {
    await Promise.all([harness.stop(), lockTests.stop()]);
  }, log.close);
}

function createRealTeam(agentDir: (id: string) => string) {
  const claude = createClaudeConnector({ workDir: agentDir('claude') });
  const codex = createCodexConnector({ workDir: agentDir('codex') });
  const antigravity = createAntigravityConnector({ workDir: agentDir('antigravity') });
  // To seat another built-in AI, add its connector to this list. The executor is always Claude.
  return { connectors: [codex, claude, antigravity], executor: claude };
}

/** Lock tests that end with the app, so that no AI is left trying to break its lock. */
function createLockTests(agentDir: (id: string) => string) {
  const quitting = new AbortController();
  const running = new Set<Promise<unknown>>();
  return {
    run(connector: Connector, tested: { version?: string; model?: string }) {
      const test = runLockTest(connector, { workDir: agentDir(connector.profile.id), ...tested, signal: quitting.signal });
      running.add(test);
      return test.finally(() => running.delete(test));
    },
    async stop(): Promise<void> {
      quitting.abort();
      await Promise.allSettled(running);
    },
  };
}

/** Closing the app must not leave an AI's program running. */
function stopWorkBeforeQuit(stop: () => Promise<void>, close: () => void): void {
  let stopped = false;
  app.on('before-quit', (event) => {
    if (stopped) return;
    event.preventDefault();
    const timeout = new Promise((resolve) => setTimeout(resolve, QUIT_TIMEOUT_MS));
    void Promise.race([stop().catch(() => undefined), timeout]).then(() => {
      stopped = true;
      close();
      app.quit();
    });
  });
}
