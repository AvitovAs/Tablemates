/** Electron wraps errors from the main process. This keeps only the sentence written for the user. */
export function errorMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/^Error invoking remote method '[^']*':\s*(\w*Error:\s*)?/, '');
}
