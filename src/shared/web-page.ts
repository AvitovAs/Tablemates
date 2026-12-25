/** True for a file that a browser shows as a page. */
export function isWebPage(file: string): boolean {
  return /\.html?$/i.test(file);
}
