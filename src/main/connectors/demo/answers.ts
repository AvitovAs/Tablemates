/** What the pretend AIs say. */

/** `asked` is the user's message, so that the demo answers what was really asked. */
export function demoPlan(asked: string) {
  const job = { mode: 'solo' as const, files: [] as string[] };
  return {
    title: asked.length > 60 ? `${asked.slice(0, 59)}…` : asked,
    reply: 'I split this into three jobs: write it, put it on your PC and try it, then check it.',
    jobs: [
      {
        ...job,
        id: 'draft',
        title: 'Write it',
        role: 'coder',
        instructions: 'Write the code. Do not touch the PC.',
        dependsOn: [] as string[],
        reviews: null as string | null,
      },
      {
        ...job,
        id: 'apply',
        title: 'Put it on your PC and try it',
        role: 'executor',
        instructions: 'Check the draft, apply it to the project and run the tests.',
        dependsOn: ['draft'],
        reviews: null,
      },
      {
        ...job,
        id: 'review',
        title: 'Check it',
        role: 'reviewer',
        instructions: 'Look for bugs and missing requirements.',
        dependsOn: ['apply'],
        reviews: 'apply',
      },
    ],
  };
}

export const DEMO_DRAFT = `### src/example.ts

\`\`\`ts
// A demo answer. The real AIs write what you asked for.
export function example(): string {
  return 'Hello from the demo';
}
\`\`\`

This is what a draft looks like.`;

export const DEMO_QUESTION = 'QUESTION: Should it also work on phones? [Yes | No, only on the PC]';

export const DEMO_REVIEW = 'I checked the change against the task and found no bugs.\n\nVERDICT: APPROVE';

export const DEMO_REPORT = 'The work is drafted and checked. This was a demo with pretend AIs, so nothing on your PC changed.';
