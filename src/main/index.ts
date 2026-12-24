import { join } from 'node:path';
import { app, type BrowserWindow, dialog, safeStorage } from 'electron';
import { API_STREAMS } from '@shared/api';
import type { HarnessEvent } from '@shared/events';
import { applyEvent, buildRoom } from '@shared/room-state';
import {
  createAntigravityConnector,
  createClaudeConnector,
  createCodexConnector,
  createDemoTeam,
  createTextApiConnector,
  runLockTest,
} from './connectors';
import { SECRET_GLOBS } from './gate/policy';
import { whyNotProject } from './gate/project-folder';
import type { Connector } from './connectors/connector';
import { createHarness } from './harness/harness';
import { historyCopy } from './history-copy';
import { type ApiHandlers, serveApi } from './ipc';
import { notify } from './notify';
import { findProgram } from './platform/find-program';
import { createCheckpointStore } from './store/checkpoints';
import { dataFolder } from './store/data-folder';
import { openEventLog } from './store/event-log';
import { openSecretStore } from './store/secret-store';
import { openSettingsStore } from './store/settings-store';
import { createTeam } from './team/team';
import { openWindow } from './window';

/** Creates every part and connects them. This is the only file that knows them all. */

const APP_ID = 'com.tablemates.app';
const demo = process.argv.includes('--demo');
const HEALTH_MAX_AGE_MS = 10 * 60_000;
const QUIT_TIMEOUT_MS = 5_000;

app.setPath('userData', process.env.TABLEMATES_DATA ?? dataFolder(app.getPath('appData'), demo));

// Windows shows notifications only for an app it can name.
app.setAppUserModelId(APP_ID);

if (app.requestSingleInstanceLock()) {
  app.whenReady().then(start).catch(showStartError);
} else {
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
  const push = (channel: string, value: unknown) => {
    if (window && !window.isDestroyed()) window.webContents.send(channel, value);
  };
  const emit = (event: HarnessEvent) => {
    // The window gets the full event, the history a copy without secrets.
    const record = { ...log.append(historyCopy(event)), event };
    room = applyEvent(room, record);
    push(API_STREAMS.onEvent, record);
    notify(event, window, (id) => team.connector(id)?.profile.name ?? 'An AI');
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
    checkpoints: createCheckpointStore(dataPath('checkpoints'), () => findProgram('git'), SECRET_GLOBS),
    onLockBroken: team.breakLock,
  });

  const updateSettings: typeof settings.update = (change) => {
    const updated = settings.update(change);
    push(API_STREAMS.onSettings, updated);
    return updated;
  };

  const handlers: ApiHandlers = {
    getSnapshot: async () => ({ records: log.all(), settings: settings.get(), agents: team.list(), demo }),
    send: async (text) => {
      // A program that updated itself since the last check has to pass the lock test again.
      await team.refresh(HEALTH_MAX_AGE_MS);
      await harness.send(String(text));
    },
    stop: () => harness.stop(),
    answerQuestion: async (id, answer) => harness.answerQuestion(String(id), String(answer)),
    resolveApproval: async (id, approved) => harness.resolveApproval(String(id), approved === true),
    undo: (id) => harness.undo(String(id)),
    chooseProject: async () => {
      const choice = window && (await dialog.showOpenDialog(window, { title: 'Choose the project folder', properties: ['openDirectory', 'createDirectory'] }));
      const folder = choice?.filePaths[0];
      if (!folder) return;
      const problem = whyNotProject(folder, { home: app.getPath('home'), data: app.getPath('userData') });
      if (problem) throw new Error(problem);
      updateSettings((s) => ({ ...s, projectDir: folder }));
    },
    saveSettings: async ({ brief, roles, limits }) => {
      updateSettings((s) => ({ ...s, brief: brief ?? s.brief, roles: roles ?? s.roles, limits: limits ?? s.limits }));
    },
    refreshAgents: () => team.refresh(),
    runLockTest: (id) => team.runLockTest(id),
    addCustomAgent: async (agent) => {
      await team.addCustom(agent);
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
  void team.refresh();

  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on('window-all-closed', () => app.quit());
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
    run(connector: Connector, version?: string) {
      const test = runLockTest(connector, { workDir: agentDir(connector.profile.id), version, signal: quitting.signal });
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
