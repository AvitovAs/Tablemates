import { join } from 'node:path';
import { findProgram } from '../../platform/find-program';

/** Google's own program, as the user installed it. Its terms only allow running it unmodified. */
export function agyProgram(): string | undefined {
  const local = process.env.LOCALAPPDATA;
  return findProgram('agy', local ? [join(local, 'agy', 'bin')] : []);
}
