import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import type { RequestOutcome } from '@shared/events';
import { parseMention, type Mention } from './mention';
import { runRequest } from './request-run';
import { createRun, type Run } from './run';
import { headline, messageOf } from './text';
import type { Harness, HarnessDeps } from './types';
import { createWaitingRoom } from './waiting-room';

/** The front door: takes the user's requests, one at a time. */
export function createHarness(deps: HarnessDeps): Harness {
  const waiting = createWaitingRoom();
  let active: { controller: AbortController; done: Promise<void> } | undefined;
  let undoing = false;

  function ensureIdle(): void {
    if (active) throw new Error('A request is still running. Stop it, or answer its question, first.');
    if (undoing) throw new Error('Wait until the undo has finished.');
  }

  function projectFolder(): string {
    const { projectDir } = deps.getSettings();
    if (!projectDir) throw new Error('Choose a project folder first.');
    if (!existsSync(projectDir)) throw new Error('The project folder was not found. Choose it again.');
    return projectDir;
  }

  /** The AI named with "@", after checking that it can take the message. */
  function mentionIn(message: string): Mention | null {
    const agents = deps.getAgents();
    const mention = parseMention(message, agents.map((a) => ({ id: a.profile.id, name: a.profile.name })));
    if (!mention) return null;
    const agent = agents.find((a) => a.profile.id === mention.agentId);
    if (!agent) return null;
    const { name } = agent.profile;
    if (!agent.canWork) {
      const why = agent.health.state === 'ready' ? 'It has not passed its safety test.' : agent.health.detail;
      throw new Error(`${name} cannot work right now. ${why}`);
    }
    if (!mention.rest) throw new Error(`Write what ${name} should do.`);
    return mention;
  }

  async function carryOut(run: Run, controller: AbortController, message: string, mention: Mention | null): Promise<void> {
    await Promise.resolve(); // Lets send() note that a request is active before anything else happens.
    let outcome: RequestOutcome;
    try {
      outcome = await runRequest(run, message, mention);
      if (controller.signal.aborted) outcome = 'stopped';
    } catch (error) {
      outcome = controller.signal.aborted ? 'stopped' : 'failed';
      if (outcome === 'failed') run.say('harness', `Something went wrong, so this request ended. ${messageOf(error)}`);
    }
    if (outcome === 'stopped') run.say('harness', 'Stopped.');
    controller.abort(); // Nothing that belongs to this request may go on after it.
    deps.emit({ type: 'request.finished', requestId: run.requestId, outcome });
  }

  return {
    async send(text) {
      ensureIdle();
      const message = text.trim();
      if (!message) throw new Error('Write what you want done.');
      const projectDir = projectFolder();
      const mention = mentionIn(message);
      const controller = new AbortController();
      const requestId = randomUUID();
      deps.emit({ type: 'request.started', requestId, title: headline(mention?.rest ?? message), projectDir });
      const run = createRun(requestId, projectDir, deps, controller, waiting);
      run.say('you', message);
      const done = carryOut(run, controller, message, mention)
        .catch((error) => console.error('The request could not be saved:', error))
        .finally(() => (active = undefined));
      active = { controller, done };
    },

    async stop() {
      active?.controller.abort();
      await active?.done;
    },

    answerQuestion(id, answer) {
      if (!answer.trim()) throw new Error('Write an answer first.');
      waiting.questions.resolve(id, answer.trim());
    },

    resolveApproval(id, answer) {
      waiting.approvals.resolve(id, answer);
    },

    async undo(taskId) {
      ensureIdle();
      const { checkpoints, requests } = deps.getRoom();
      const made = checkpoints.filter((c) => c.taskId === taskId);
      if (!made[0]) throw new Error('That change was not found.');
      const { requestId } = made[0];
      const left = made.filter((c) => !c.undone);
      if (!left.length) throw new Error('That change was already undone.');
      const projectDir = projectFolder();
      const madeIn = requests.find((r) => r.id === requestId)?.projectDir;
      if (madeIn && madeIn !== projectDir) throw new Error(`That change was made in another project. Open ${madeIn} first.`);
      undoing = true;
      try {
        await deps.checkpoints.undo(projectDir, left.map(({ before, after, files }) => ({ before, after, files })));
      } finally {
        undoing = false;
      }
      left.forEach(({ id }) => deps.emit({ type: 'checkpoint.undone', checkpointId: id }));
      const files = [...new Set(left.flatMap((c) => c.files))];
      const text = `Undone. These files are as they were before the task: ${files.join(', ')}`;
      deps.emit({ type: 'message.added', message: { id: randomUUID(), requestId, from: 'harness', text } });
    },

    async changedLines(taskId, file) {
      const { checkpoints, requests } = deps.getRoom();
      const made = checkpoints.filter((c) => c.taskId === taskId);
      const [first, last] = [made[0], made.at(-1)];
      // Old histories do not name the project.
      const madeIn = requests.find((r) => r.id === first?.requestId)?.projectDir ?? projectFolder();
      if (!first || !last) throw new Error('That change was not found.');
      return (await deps.checkpoints.changes(madeIn, first.before, last.after, file)).diff;
    },

    recover() {
      for (const request of deps.getRoom().requests.filter((r) => !r.outcome)) {
        deps.emit({ type: 'request.finished', requestId: request.id, outcome: 'stopped' });
      }
    },

    idle: () => active?.done ?? Promise.resolve(),
  };
}
