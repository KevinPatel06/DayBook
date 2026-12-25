/**
 * The line to the DayBook app around this page. The budget's data and the
 * phone's features (share sheet, buzzes, reminders) live on the app side; the
 * page asks for them by channel name and gets an answer back.
 */
interface Reply {
  id: number;
  ok: boolean;
  value?: unknown;
  error?: string;
}
interface Host {
  postMessage(data: string): void;
}
declare global {
  interface Window {
    ReactNativeWebView?: Host;
    /** Called by the app: answers to `call`, and events it wants the page to know about. */
    __daybook: { reply(r: Reply): void; event(name: string): void };
  }
}

const waiting = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
let lastId = 0;

/** JSON has no `undefined`: a trailing one would arrive as null and skip a default. */
function trim(args: unknown[]): unknown[] {
  let n = args.length;
  while (n > 0 && args[n - 1] === undefined) n--;
  return args.slice(0, n);
}

function post(message: { id: number; channel: string; args: unknown[] }): void {
  const host = window.ReactNativeWebView;
  if (!host) throw new Error('This page only works inside DayBook.');
  host.postMessage(JSON.stringify(message));
}

/** Ask the app for something and wait for the answer. */
// Loose by default, like the desktop app's preload: screens say what they expect.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function call<T = any>(channel: string, ...args: unknown[]): Promise<T> {
  const id = ++lastId;
  return new Promise<T>((resolve, reject) => {
    waiting.set(id, { resolve: resolve as (v: unknown) => void, reject });
    try {
      post({ id, channel, args: trim(args) });
    } catch (e) {
      waiting.delete(id);
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

/** Tell the app something; no answer expected. */
export function tell(channel: string, ...args: unknown[]): void {
  try {
    post({ id: 0, channel, args: trim(args) });
  } catch {
    // Outside the app there is nobody to tell.
  }
}

export function installBridge(): void {
  window.__daybook = {
    reply({ id, ok, value, error }) {
      const w = waiting.get(id);
      if (!w) return;
      waiting.delete(id);
      if (ok) w.resolve(value);
      else w.reject(new Error(error ?? 'Something went wrong.'));
    },
    event(name) {
      window.dispatchEvent(new Event(name));
    },
  };
}
