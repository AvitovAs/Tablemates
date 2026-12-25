import { join } from 'node:path';
import { findProgram } from '../../platform/find-program';

/** Google's own program, as the user installed it. Its terms only allow running it unmodified. */
export function agyProgram(): string | undefined {
  const local = process.env.LOCALAPPDATA;
  // An app that was open during the installation still has the old Path, so winget's folder is searched too.
  const winget = ['Microsoft', 'WinGet', 'Packages', 'Google.AntigravityCLI_Microsoft.Winget.Source_8wekyb3d8bbwe'];
  return findProgram('agy', local ? [join(local, 'agy', 'bin'), join(local, ...winget)] : []);
}
