import type { createApi } from './platform/api';

declare global {
  interface Window {
    api: ReturnType<typeof createApi>;
  }
}

export {};
