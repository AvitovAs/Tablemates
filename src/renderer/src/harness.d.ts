import type { HarnessApi } from '@shared/api';

declare global {
  interface Window {
    /** Put here by the preload script. */
    harness: HarnessApi;
  }
}
