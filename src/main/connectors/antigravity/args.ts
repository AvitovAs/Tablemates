/** How Antigravity is locked. Change it only together with the lock test. */
export const LOCKED_SETTINGS = {
  permissions: {
    deny: ['command(*)', 'read_file(*)', 'write_file(*)', 'mcp(*)', 'read_url(*)', 'execute_url(*)'],
  },
  toolPermission: 'strict',
};

export interface AgyFiles {
  settings: string;
  schema?: string;
}

export function agyArgs(files: AgyFiles, model?: string): string[] {
  return [
    '--input-format',
    'stream-json',
    '--output-format',
    'stream-json',
    '--sandbox',
    '--settings',
    files.settings,
    ...(files.schema ? ['--json-schema', files.schema] : []),
    ...(model ? ['--model', model] : []),
    // Must be last, with the empty value attached: the prompt comes from stdin.
    '-p=',
  ];
}

/** The one line written to stdin. */
export function agyInput(content: string): string {
  return `${JSON.stringify({ event: 'user', message: { content } })}\n`;
}
