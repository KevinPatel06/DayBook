// "Add anything": sorts what was typed into expenses, plans, tasks and notes. Rules only, so it works offline.
import { type QuickAddContext, closestDate, parseQuickAddItem } from '../../budget/shared/quickAdd';
import { OTHER } from '../domain/categories';
import { newDraft, planWindow, type PlanDraft } from '../domain/plans';
import type { BlockId, ISODate, Minutes, PlanCategory, PlanKind, When } from '../domain/types';
import { addDays, daysBetween, fromISODate, toISODate, weekdayOf } from '../lib/dates';
import { shortDate, weekdayShort, whenLabel } from '../lib/format';

export type AddKind = 'expense' | 'plan' | 'task' | 'note';
export const KINDS: AddKind[] = ['expense', 'plan', 'task', 'note'];
export const KIND_NAME: Record<AddKind, string> = { expense: 'Expense', plan: 'Plan', task: 'Task', note: 'Note' };

export interface AddItem {
  /** The piece of text this came from. */
  raw: string;
  kind: AddKind;
  title: string;
  /** The line under the title: amount and day, day and time, or where it goes. */
  detail: string;
  /** Why it can't be saved as it is, or null when it's ready. */
  problem: string | null;
  expense: { description: string; amount: number | null; date: ISODate; category_id: number | null };
  plan: PlanDraft;
  due: ISODate | null;
}

const CHORE = /^(call|pay|book|buy|email|text|message|fix|clean|return|renew|send|pick up|drop off|wash|order|cancel|finish|submit|print|get|take out|ask|check|make|write)\b/i;
const NOTE = /^(?:note|idea|remember)\s*[:\-–]?\s+/i;
const EVENING = /\b(dinner|supper|movie|movies|party|drinks|concert|show|game|bar|club|date|tonight|evening)\b/i;
const MORNING = /\b(breakfast|brunch|morning)\b/i;
const NUMBER = /\d/;

/** Splits on commas, semicolons and new lines; on "and" only when both sides stand on their own. */
export function splitText(text: string): string[] {
  return text
    .split(/[;\n]|,(?!\d{3}\b)/)
    .flatMap((part) => {
      const bits = part.split(/\s+and\s+/i);
      const out: string[] = [];
      for (const bit of bits) {
        const last = out[out.length - 1];
        const apart = last !== undefined && ((NUMBER.test(last) && NUMBER.test(bit)) || CHORE.test(bit.trim()));
        if (last === undefined || apart) out.push(bit);
        else out[out.length - 1] = `${last} and ${bit}`;
      }
      return out;
    })
    .map((s) => s.trim())
    .filter(Boolean);
}

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY_WORD = '(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)';
const MONTH_WORD = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

/** This year's date, or next year's once it has passed. Null for a day that doesn't exist. */
function comingDate(today: ISODate, month: number, day: number): ISODate | null {
  const year = fromISODate(today).getFullYear();
  for (const y of [year, year + 1]) {
    const d = new Date(y, month, day);
    if (d.getMonth() !== month) return null;
    if (toISODate(d) >= today) return toISODate(d);
  }
  return null;
}

type DayWord = 'none' | 'past' | 'today' | 'weekday' | 'ahead';
interface Found {
  rest: string;
  day: ISODate | null;
  word: DayWord;
  time: Minutes | null;
}

/** Finds a day and a time ahead of now, and takes them out of the text. */
function findWhen(raw: string, today: ISODate): Found {
  let rest = raw;
  let day: ISODate | null = null;
  let word: DayWord = 'none';
  let time: Minutes | null = null;
  /** "Dec 25" on Dec 28: next year's for a plan, but a few days ago for an expense. */
  let justPassed = false;
  const take = (re: RegExp) => {
    const m = rest.match(re);
    if (m) rest = rest.replace(m[0], ' ');
    return m;
  };

  let m: RegExpMatchArray | null;
  if (/\b(yesterday|\d+\s+days?\s+ago|last\s+(?:night|week|mon|tue|wed|thu|fri|sat|sun))/i.test(rest)) word = 'past';
  else if ((m = take(/\bin\s+(\d{1,2})\s+(days?|weeks?)\b/i))) {
    day = addDays(today, Number(m[1]) * (/^w/i.test(m[2]) ? 7 : 1));
    word = 'ahead';
  } else if (take(/\b(tomorrow|tmrw|tmr)\b/i)) {
    day = addDays(today, 1);
    word = 'ahead';
  } else if (take(/\btonight\b/i)) {
    day = today;
    word = 'ahead';
  } else if (take(/\btoday\b/i)) {
    day = today;
    word = 'today';
  } else if ((m = take(new RegExp(`\\b(?:on\\s+)?(next\\s+|this\\s+)?${DAY_WORD}\\b`, 'i')))) {
    const ahead = (WEEKDAYS.indexOf(m[2].slice(0, 3).toLowerCase()) - weekdayOf(today) + 7) % 7;
    const next = /next/i.test(m[1] ?? '');
    // "Next Friday" is next week's; a plain "Friday" is the coming one, today included.
    day = next ? addDays(today, 7 - weekdayOf(today) + WEEKDAYS.indexOf(m[2].slice(0, 3).toLowerCase())) : addDays(today, ahead);
    word = next ? 'ahead' : 'weekday';
  } else {
    m = take(new RegExp(`\\b(?:on\\s+)?${MONTH_WORD}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i'));
    const swapped = m ? null : take(new RegExp(`\\b(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_WORD}\\b`, 'i'));
    const month = m?.[1] ?? swapped?.[2];
    const date = m?.[2] ?? swapped?.[1];
    if (month && date) {
      const at = MONTHS.indexOf(month.slice(0, 3).toLowerCase());
      day = comingDate(today, at, Number(date));
      justPassed = (closestDate(today, at + 1, Number(date)) ?? today) < today;
      if (day) word = 'ahead';
      else rest = raw;
    }
  }

  const clock = (h: number, min: number, half?: string): Minutes | null => {
    if (h > 23 || min > 59 || (half && (h < 1 || h > 12))) return null;
    if (half) return ((h % 12) + (/^p/i.test(half) ? 12 : 0)) * 60 + min;
    if (h === 0 || h > 12) return h * 60 + min;
    // No am or pm: 1–7 and 12 are afternoon or evening unless it's a morning thing; 8–11 are morning unless it's an evening one.
    const pm = h === 12 || (h < 8 ? !MORNING.test(raw) : EVENING.test(raw));
    return ((h % 12) + (pm ? 12 : 0)) * 60 + min;
  };
  if ((m = take(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)(?=\W|$)/i))) time = clock(Number(m[1]), Number(m[2] ?? 0), m[3]);
  else if ((m = take(/\b(?:at\s+)?(\d{1,2}):(\d{2})\b/))) time = clock(Number(m[1]), Number(m[2]));
  else if ((m = take(/\b(?:at\s+)?noon\b/i))) time = 12 * 60;
  else if ((m = take(/\bat\s+(1[0-2]|[1-9])\b(?![.\d])/i))) time = clock(Number(m[1]), 0);
  // "Dinner Fri 7": a small whole number after a day ahead is an hour, not dollars.
  else if ((word === 'ahead' || word === 'weekday') && !justPassed && (m = take(/(?:^|\s)(1[0-2]|[1-9])(?=\s|$)/))) time = clock(Number(m[1]), 0);
  return { rest, day, word, time };
}

const KIND_WORDS: [PlanKind, RegExp][] = [
  ['lunch', /\b(lunch|brunch)\b/i],
  ['dinner', /\b(dinner|supper)\b/i],
  ['hangout', /\b(hang ?out|movies?|party|drinks|coffee with|game night)\b/i],
];

/** A category named in the text ("climbing Thu 7"), or one of the usual words for the built-in ones. */
function planKind(text: string, categories: PlanCategory[]): PlanKind {
  const lower = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const named = categories.filter((c) => c.id !== OTHER && lower.includes(` ${c.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `));
  // The longest name wins: "Game night" over "Game".
  if (named.length) return named.sort((a, b) => b.name.length - a.name.length)[0].id;
  return KIND_WORDS.find(([id, words]) => words.test(text) && categories.some((c) => c.id === id))?.[0] ?? OTHER;
}

const usualBlock = (text: string): BlockId => (MORNING.test(text) ? 'morning' : /\b(lunch|afternoon)\b/i.test(text) ? 'afternoon' : 'evening');

function tidy(text: string, fallback: string): string {
  const s = text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s\-:@]+|[\s\-:@]+$/g, '')
    .replace(/\s+(at|on|for|by|due|this)$/i, '')
    .trim();
  const title = s || fallback.trim();
  return title.charAt(0).toUpperCase() + title.slice(1);
}

function guess(raw: string, found: Found, amount: number | null): AddKind {
  if (NOTE.test(raw)) return 'note';
  if (raw.includes('$') && amount !== null) return 'expense';
  if (found.word === 'past') return amount !== null ? 'expense' : 'note';
  if (found.time !== null) return 'plan';
  if (amount !== null) return 'expense';
  if (CHORE.test(raw)) return 'task';
  return found.day ? 'plan' : 'task';
}

const dayText = (d: ISODate, today: ISODate) =>
  d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : d === addDays(today, -1) ? 'Yesterday' : `${weekdayShort(d)}, ${shortDate(d)}`;

/** Plans are always close by, so they don't need this: an expense or a task can be a year off. */
const dayWithYear = (d: ISODate, today: ISODate) => (d.slice(0, 4) === today.slice(0, 4) || Math.abs(daysBetween(today, d)) <= 1 ? dayText(d, today) : `${shortDate(d)}, ${d.slice(0, 4)}`);

export interface AddContext extends QuickAddContext {
  /** False when the budget couldn't be opened: expenses can't be saved then. */
  budgetOpen: boolean;
  planCategories: PlanCategory[];
}

/** `pick` is the kind the owner chose for this item, if they changed it. */
export function parseItem(raw: string, ctx: AddContext, pick?: AddKind): AddItem {
  const found = findWhen(raw, ctx.today);
  const spent = parseQuickAddItem(raw, ctx);
  // The hour in "dinner Fri 7:30" isn't an amount, unless the owner says this is an expense.
  // Nor is the number in "in 2 weeks".
  const amount = found.time !== null && !raw.includes('$') ? null : found.word === 'ahead' ? parseQuickAddItem(found.rest, ctx).amount : spent.amount;
  const windowEnd = planWindow(ctx.today).last;
  let kind = pick ?? guess(raw, found, amount);
  // Plans reach 8 weeks ahead. Further out, keep it as a task due that day.
  if (!pick && kind === 'plan' && found.day && found.day > windowEnd) kind = 'task';

  const title = tidy(found.rest, raw);
  const when: When = found.time !== null ? { kind: 'at', time: found.time } : { kind: 'block', block: usualBlock(raw) };
  const plan: PlanDraft = { ...newDraft(found.day ?? ctx.today, title), kind: planKind(raw, ctx.planCategories), when };
  const expense = { description: spent.description, amount: spent.amount, date: spent.date, category_id: spent.category_id };
  const base = { raw, kind, expense, plan, due: found.day, problem: null };

  if (kind === 'expense') {
    const category = ctx.categories.find((c) => c.id === expense.category_id)?.name;
    const problem = !ctx.budgetOpen ? "The budget couldn't open" : expense.amount === null || expense.amount <= 0 ? 'Add an amount' : !expense.description ? 'Say what it was for' : null;
    // The day before the category: a long one is cut off at the end of the line.
    const line = [expense.amount !== null ? `$${expense.amount.toFixed(2)}` : null, dayWithYear(expense.date, ctx.today), category].filter(Boolean).join(' · ');
    return { ...base, title: expense.description || tidy(raw, raw), detail: problem ?? line, problem };
  }
  if (kind === 'plan') {
    const problem = plan.date > windowEnd ? 'Plans go up to 8 weeks ahead' : null;
    return { ...base, title, detail: problem ?? `${dayText(plan.date, ctx.today)} · ${whenLabel(when)}`, problem };
  }
  if (kind === 'task') return { ...base, title, detail: found.day ? `Priorities · due ${dayWithYear(found.day, ctx.today)}` : 'Priorities · Soon' };
  const text = raw.replace(NOTE, '');
  return { ...base, title: text.charAt(0).toUpperCase() + text.slice(1), detail: 'Notes to sort' };
}

export const nextKind = (k: AddKind): AddKind => KINDS[(KINDS.indexOf(k) + 1) % KINDS.length];
