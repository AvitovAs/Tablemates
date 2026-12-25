/** Variables that say how to sign in (or where the shell is) stay. The rest belong to a parent session. */
const KEPT = /^CLAUDE_CODE_(OAUTH_|API_KEY|CLIENT_CERT|CLIENT_KEY|SKIP_\w+_AUTH$|USE_(BEDROCK|VERTEX|FOUNDRY)$|GIT_BASH_PATH$)/;

/** The environment Claude is started with. */
export function claudeEnv(parent: NodeJS.ProcessEnv = process.env): Record<string, string | undefined> {
  const inherited = Object.entries(parent).filter(
    ([name]) => name !== 'CLAUDECODE' && (!name.startsWith('CLAUDE_CODE_') || KEPT.test(name)),
  );
  return {
    ...Object.fromEntries(inherited),
    // The account's own connectors, such as mail or drive, stay out of the app.
    ENABLE_CLAUDEAI_MCP_SERVERS: 'false',
    CLAUDE_AGENT_SDK_CLIENT_APP: 'tablemates',
    // Work left running after a turn would slip past the checkpoint taken when the turn ends.
    CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1',
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    // Without this, "@C:/some/file" in a prompt, such as in another AI's answer, sends that file along without asking the gate.
    CLAUDE_CODE_DISABLE_ATTACHMENTS: '1',
  };
}
