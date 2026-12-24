import { openJsonFile } from './json-file';

/** Encrypts with a key that stays on this PC. The app passes in Windows' own protection. */
export interface Cipher {
  encrypt(text: string): string;
  decrypt(text: string): string;
}

export interface SecretStore {
  get(id: string): string | undefined;
  set(id: string, value: string): void;
  remove(id: string): void;
}

export function openSecretStore(path: string, cipher: Cipher): SecretStore {
  const file = openJsonFile(path);
  const saved = new Map(Object.entries(file.saved ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  const save = () => file.write(Object.fromEntries(saved));

  return {
    get(id) {
      const encrypted = saved.get(id);
      if (encrypted === undefined) return undefined;
      try {
        return cipher.decrypt(encrypted);
      } catch {
        // Saved under another Windows account or damaged: the user has to type the key again.
        return undefined;
      }
    },
    set(id, value) {
      saved.set(id, cipher.encrypt(value));
      save();
    },
    remove(id) {
      if (saved.delete(id)) save();
    },
  };
}
