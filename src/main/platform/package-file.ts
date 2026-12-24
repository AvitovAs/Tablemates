import { createRequire } from 'node:module';
import { dirname, join, sep } from 'node:path';

/** Windows cannot start a program from inside app.asar, so packaged programs live in app.asar.unpacked. */
export function unpackedPath(path: string): string {
  return path.replace(`app.asar${sep}`, `app.asar.unpacked${sep}`);
}

/** A file inside an installed npm package, or undefined when the package is not installed. */
export function packageFile(packageName: string, ...parts: string[]): string | undefined {
  try {
    const manifest = createRequire(import.meta.url).resolve(`${packageName}/package.json`);
    return unpackedPath(join(dirname(manifest), ...parts));
  } catch {
    return undefined;
  }
}
