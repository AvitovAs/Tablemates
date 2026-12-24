import { roleById } from '@shared/roles';
import type { Task } from '@shared/tasks';
import { runExecutor } from './executor-task';
import { fixPrompt, reviewPrompt } from './prompts';
import { parseVerdict } from './protocol';
import { askSeat } from './specialist';
import { shortForm, stopped } from './text';
import { contextFor, fullResult, type TaskResult, type Work } from './work';

/** Check, fix, check again, until the reviewer approves or the user decides. */

const ACCEPT = 'Accept as it is';
const ONE_MORE = 'One more round';
const STOP = 'Stop here';

export async function runReview(work: Work, review: Task, target: Task): Promise<TaskResult> {
  const { run } = work;
  let limit = run.deps.getSettings().limits.fixRounds;

  for (let round = 0; ; round++) {
    const current = work.results.get(target.id);
    if (!current) throw new Error('There is no work to review.');
    run.setStatus(target.id, 'needs-review');
    const prompt = reviewPrompt(contextFor(work, review), run.nameOf(current.agentId), fullResult(current));
    const answer = await askSeat(work, review, 0, prompt, 'Checking the work', target.agents.slice(0, 1));
    run.say(answer.agentId, shortForm(answer.text), { taskId: review.id });
    if (parseVerdict(answer.text) === 'approve') return approve(work, target, answer);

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
        throw stopped();
      }
      limit++;
      if (said !== ONE_MORE.toLowerCase()) fixes += `\n\nThe user also says: ${choice}`;
    }

    run.handOff(review.id, answer.agentId, current.agentId, 'Fixes to make', fixes);
    const redone = await redo(work, target, current, fixes);
    work.results.set(target.id, redone);
    run.handOff(target.id, redone.agentId, answer.agentId, roleById(target.role).handsOver, fullResult(redone));
  }
}

function approve({ run }: Work, target: Task, answer: TaskResult): TaskResult {
  run.setStatus(target.id, 'done');
  return answer;
}

async function redo(work: Work, target: Task, earlier: TaskResult, fixes: string): Promise<TaskResult> {
  const prompt = fixPrompt(contextFor(work, target), earlier.text, fixes);
  if (target.role !== 'executor') {
    const author = Math.max(0, target.agents.indexOf(earlier.agentId));
    const answer = await askSeat(work, target, author, prompt, 'Fixing');
    work.run.say(answer.agentId, shortForm(answer.text), { taskId: target.id });
    return answer;
  }
  const redone = await runExecutor(work, target, prompt, 'Fixing');
  work.run.say(redone.agentId, shortForm(redone.text), { taskId: target.id });
  // The next review needs every change made so far, not only the latest fixes.
  const diff = [earlier.diff, redone.diff].filter(Boolean).join('\n');
  return { ...redone, diff: diff || undefined };
}
