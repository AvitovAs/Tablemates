import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import type { RequestOutcome } from '@shared/events';
import { parseMention, type Mention } from './mention';
import { runRequest } from './request-run';
import { createRun, type Run } from './run';
import { headline, messageOf } from './text';
import type { Harness, HarnessDeps } from './types';
import { createWaitingRoom } from './waiting-room';

export type { Harness, HarnessDeps } from './types';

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
      const why = agent.health.state === 'ready' ? 'Its lock test has not passed.' : agent.health.detail;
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
      deps.emit({ type: 'request.started', requestId, title: headline(mention?.rest ?? message) });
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

    resolveApproval(id, approved) {
      waiting.approvals.resolve(id, approved);
    },

    async undo(checkpointId) {
      ensureIdle();
      const checkpoint = deps.getRoom().checkpoints.find((c) => c.id === checkpointId);
      if (!checkpoint) throw new Error('That change was not found.');
      if (checkpoint.undone) throw new Error('That change was already undone.');
      const projectDir = projectFolder();
      const { before, after, files, requestId } = checkpoint;
      undoing = true;
      try {
        await deps.checkpoints.undo(projectDir, { before, after, files });
      } finally {
        undoing = false;
      }
      deps.emit({ type: 'checkpoint.undone', checkpointId });
      const text = `Undone. These files are as they were before the task: ${files.join(', ')}`;
      deps.emit({ type: 'message.added', message: { id: randomUUID(), requestId, from: 'harness', text } });
    },

    recover() {
      for (const request of deps.getRoom().requests.filter((r) => !r.outcome)) {
        deps.emit({ type: 'request.finished', requestId: request.id, outcome: 'stopped' });
      }
    },

    idle: () => active?.done ?? Promise.resolve(),
  };
}
