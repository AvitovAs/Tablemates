/**
 * How Codex is locked. Verified against codex-cli 0.180.0: change it only together with the lock test.
 * 'apps' matters most: without it the ChatGPT account's own tools, such as GitHub, are reachable.
 */
const DISABLED_FEATURES = [
  'shell_tool',
  'unified_exec',
  'apps',
  'plugins',
  'remote_plugin',
  'browser_use',
  'browser_use_external',
  'browser_use_full_cdp_access',
  'in_app_browser',
  'computer_use',
  'image_generation',
  'hooks',
  'multi_agent',
  'goals',
  'tool_suggest',
  'skill_mcp_dependency_install',
  'shell_snapshot',
  'view_image',
  'workspace_dependencies',
  // With it, a model that asked a question slept while waiting for an answer that cannot come.
  'sleep_tool',
];

export function codexArgs({ schemaFile, model }: { schemaFile?: string; model?: string } = {}): string[] {
  return [
    'exec',
    '--json',
    '--sandbox',
    'read-only',
    '--skip-git-repo-check',
    '--ephemeral',
    '--ignore-user-config',
    '--ignore-rules',
    '--no-subagents',
    '--web-search',
    'disabled',
    ...DISABLED_FEATURES.flatMap((feature) => ['--disable', feature]),
    '-c',
    'approval_policy="never"',
    ...(model ? ['--model', model] : []),
    ...(schemaFile ? ['--output-schema', schemaFile] : []),
    // Read the prompt from stdin.
    '-',
  ];
}
