import { FIXES_LABEL } from '@shared/events';
import { roleById, type RoleId } from '@shared/roles';
import type { Check } from '@shared/room-state';
import type { Task } from '@shared/tasks';
import { ConnectorError, stoppedError } from '../connectors/connector';
import { runExecutor } from './executor-task';
import { fixPrompt, reviewPrompt, systemPrompt, verdictPrompt } from './prompts';
import { parseVerdict } from './protocol';
import { askSeat } from './specialist';
import { checksOf, contextFor, fullResult, postAnswer, type TaskResult, type Work } from './work';

/** Check, fix, check again, until the reviewer approves or the user decides. */

const CHECKED_AGAIN: RoleId[] = ['coder', 'executor'];

const ACCEPT = 'Accept as it is';
const ONE_MORE = 'One more round';
const STOP = 'Stop here';

export async function runReview(work: Work, review: Task, target: Task): Promise<TaskResult> {
  const { run } = work;
  let limit = run.deps.getSettings().limits.fixRounds;
  let askedFor: string | undefined;

  for (let round = 0; ; round++) {
    const current = work.results.get(target.id);
    if (!current) throw new Error('There is no work to review.');
    run.setStatus(target.id, 'needs-review');
    const checks = checksOf(work, target).map(describeCheck);
    const changed = fullResult(current, askedFor !== undefined);
    const prompt = reviewPrompt(contextFor(work, review), run.nameOf(current.agentId), changed, checks, askedFor);
    const answer = await askSeat(work, review, 0, prompt, 'Checking the work', target.agents.slice(0, 1));
    postAnswer(work, review, answer);
    let verdict = parseVerdict(answer.text);
    // Guessing would send good work back, so the reviewer is asked. No clear answer still counts as fixes.
    verdict ??= await askForVerdict(work, review, answer);
    if (verdict === 'approve') return approve(work, target, answer);

    run.setStatus(target.id, 'needs-fixes');
    let fixes = answer.text;
    if (round >= limit) {
      const choice = await run.askUser({
        agentId: answer.agentId,
        taskId: review.id,
        text: `"${target.title}" still needs fixes after ${round} rounds of them. What now?`,
        options: [ACCEPT, ONE_MORE, STOP],
      });
      const said = choice.trim().toLowerCase();
      if (said === ACCEPT.toLowerCase()) return approve(work, target, answer);
      if (said === STOP.toLowerCase()) {
        run.stop();
        throw stoppedError();
      }
      limit++;
      if (said !== ONE_MORE.toLowerCase()) fixes += `\n\nThe user also says: ${choice}`;
    }

    run.handOff(review.id, answer.agentId, current.agentId, FIXES_LABEL, fixes);
    const redone = await redo(work, target, current, fixes);
    work.results.set(target.id, redone);
    run.handOff(target.id, redone.agentId, answer.agentId, roleById(target.role).handsOver, fullResult(redone));
    // Text that others build on, such as a plan, gets one improvement. Only code goes back and forth.
    if (!CHECKED_AGAIN.includes(target.role)) return approve(work, target, answer);
    askedFor = fixes;
  }
}

function describeCheck({ command, passed, page, phone }: Check): string {
  if (!page) return `${command}: ${passed ? 'passed' : 'failed'}`;
  const opened = `${command}: ${passed ? 'opens without errors' : 'shows errors'}`;
  if (phone === undefined) return opened;
  return `${opened}, and on a phone (375 px wide) ${phone ? `it is ${phone} px too wide` : 'nothing sticks out at the side'}`;
}

/** Asks the AI that wrote the review, and nobody else. */
async function askForVerdict({ run, caller, ask }: Work, review: Task, { agentId, text }: TaskResult): Promise<ReturnType<typeof parseVerdict>> {
  const system = systemPrompt(review.role, run.deps.getSettings());
  const call = { agentId, taskId: review.id, step: 'Giving the verdict', system, prompt: verdictPrompt(text), work: caller.textWork(agentId) };
  try {
    return parseVerdict(await ask(call));
  } catch (error) {
    if (error instanceof ConnectorError && error.code === 'stopped') throw error;
    return null;
  }
}

function approve({ run }: Work, target: Task, answer: TaskResult): TaskResult {
  run.setStatus(target.id, 'done');
  return answer;
}

async function redo(work: Work, target: Task, earlier: TaskResult, fixes: string): Promise<TaskResult> {
  const prompt = fixPrompt(contextFor(work, target, true), earlier.text, fixes, target.role === 'executor');
  if (target.role !== 'executor') {
    const author = Math.max(0, target.agents.indexOf(earlier.agentId));
    const answer = await askSeat(work, target, author, prompt, 'Fixing');
    postAnswer(work, target, answer);
    return answer;
  }
  const redone = await runExecutor(work, target, prompt, 'Fixing', earlier.before);
  postAnswer(work, target, redone);
  return { ...redone, text: `${earlier.text}\n\nAfter the review:\n${redone.text}` };
}
