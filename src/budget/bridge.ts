// Answers the budget page. It asks by channel name; the data channels run budget/core, the rest use the phone.
import type { Budget } from './budget';

/** What the phone does for the page. Each may be async; a thrown error reaches the page. */
export interface PageServices {
  [channel: string]: (...args: any[]) => unknown;
}

interface Ask {
  id: number;
  channel: string;
  args: unknown[];
}

function parseAsk(raw: string): Ask | null {
  try {
    const m = JSON.parse(raw) as Partial<Ask>;
    return typeof m?.id === 'number' && typeof m.channel === 'string' && Array.isArray(m.args) ? (m as Ask) : null;
  } catch {
    return null;
  }
}

/** Script text that hands `payload` to the page. Encoded twice, so no text in it can end the string. */
export function pageCall(fn: 'reply' | 'event', payload: unknown): string {
  const text = JSON.stringify(JSON.stringify(payload)).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `window.__daybook && window.__daybook.${fn}(JSON.parse(${text})); true;`;
}

/** Handles one message from the page and sends the answer back, unless it didn't ask for one (id 0). */
export async function answerPage(raw: string, budget: Budget, services: PageServices, send: (script: string) => void): Promise<void> {
  const ask = parseAsk(raw);
  if (!ask) return;
  try {
    const own = Object.prototype.hasOwnProperty.call(services, ask.channel) ? services[ask.channel] : null;
    const value = own ? await own(...ask.args) : budget.call(ask.channel, ask.args);
    if (ask.id) send(pageCall('reply', { id: ask.id, ok: true, value }));
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (ask.id) send(pageCall('reply', { id: ask.id, ok: false, error }));
    else console.warn(`Budget page: ${ask.channel} failed`, e);
  }
}
