/** What the pretend AIs say. */

export function demoPlan() {
  const job = { mode: 'solo' as const, files: [] as string[] };
  return {
    title: 'Add a sign-in page',
    reply: 'I split this into three jobs: draft the code, apply it on your PC, then check it.',
    jobs: [
      {
        ...job,
        id: 'draft',
        title: 'Draft the sign-in page',
        role: 'coder',
        instructions: 'Write the code for an email sign-in page. Do not touch the PC.',
        dependsOn: [] as string[],
        reviews: null as string | null,
      },
      {
        ...job,
        id: 'apply',
        title: 'Apply the change and test it',
        role: 'executor',
        instructions: 'Check the draft, apply it to the project and run the tests.',
        dependsOn: ['draft'],
        reviews: null,
      },
      {
        ...job,
        id: 'review',
        title: 'Review the change',
        role: 'reviewer',
        instructions: 'Look for bugs and missing requirements.',
        dependsOn: ['apply'],
        reviews: 'apply',
      },
    ],
  };
}

export const DEMO_DRAFT = `### src/sign-in.ts

\`\`\`ts
export function isEmail(text: string): boolean {
  return /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(text);
}
\`\`\`

The page asks for an email and checks it before sending.`;

export const DEMO_QUESTION = 'QUESTION: Should people also be able to sign in with Google? [Yes, add Google | Email only]';

export const DEMO_REVIEW = 'I checked the change against the task and found no bugs.\n\nVERDICT: APPROVE';

export const DEMO_REPORT = 'The sign-in page is drafted and checked. This was a demo, so nothing on your PC changed.';
