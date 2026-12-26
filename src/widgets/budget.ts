// What the budget's widgets show. Like data.ts: ready-made text, and a list of moments for what changes with time.
import { nextPaydayAfter } from '../../budget/shared/paydays';
import { occurrencesInRange } from '../../budget/shared/recurrence';
import type { Expense } from '../../budget/shared/types';
import { dollars } from '../budget/summary';
import type { MoneyData } from '../budget/widgetData';
import type { ISODate } from '../domain/types';
import { addDays, daysBetween, fromISODate, toISODate, weekdayOf } from '../lib/dates';
import { shortDate, weekdayShort } from '../lib/format';
import type { Entry } from './data';

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const cents = (n: number) => Math.round(n * 100) / 100;

/** One entry for now and one for each midnight after it. */
function daily<P>(now: Date, count: number, props: (date: ISODate, ahead: number) => P): Entry<P>[] {
  const today = toISODate(now);
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i);
    return { date: i === 0 ? now : fromISODate(date), props: props(date, i) };
  });
}

/** Names the owner can tell apart, for picking one on the widget. */
function named<T extends { name: string }>(list: T[]): T[] {
  const seen = new Map<string, number>();
  return list.map((x) => {
    const n = (seen.get(x.name) ?? 0) + 1;
    seen.set(x.name, n);
    return n === 1 ? x : { ...x, name: `${x.name} ${n}` };
  });
}

/** What the owner chose to spend: no bills that come by themselves, nothing paid from a fund. */
const everyday = (e: Expense) => e.recurring_id == null && e.fund_id == null && e.note !== 'Recurring';

// ——— Spending calendar ———

export interface SpendingProps {
  ready: boolean;
  /** Finished days this month with nothing spent. */
  free: number;
  /** "$328". */
  spent: string;
  /** Rows of seven, Monday first. blank: another month; none: spent nothing; low to high; ahead: still to come, or not known. */
  cells: { look: 'blank' | 'none' | 'low' | 'mid' | 'high' | 'ahead'; today: boolean }[];
}
const WEEK = 7;

export function spendingCalendar(m: MoneyData | null, now: Date): Entry<SpendingProps>[] {
  if (!m) return [{ date: now, props: { ready: false, free: 0, spent: '', cells: [] } }];
  const totals = new Map<ISODate, number>();
  let first = toISODate(now);
  for (const e of m.expenses) {
    if (e.date < first) first = e.date;
    if (everyday(e)) totals.set(e.date, (totals.get(e.date) ?? 0) + e.amount);
  }
  // A day is "high" when it's well over an even share of the month's plan.
  const share = m.month.planned.spend > 0 ? m.month.planned.spend / m.month.daysInMonth : 0;
  return daily(now, WEEK, (today) => {
    const month = today.slice(0, 7);
    const start = `${month}-01`;
    const cells: SpendingProps['cells'] = Array.from({ length: weekdayOf(start) }, () => ({ look: 'blank' as const, today: false }));
    const inMonth = [...totals].filter(([d]) => d.slice(0, 7) === month);
    const sum = inMonth.reduce((n, [, x]) => n + x, 0);
    const usual = share || (inMonth.length ? sum / inMonth.length : 0);
    let free = 0;
    for (let d = start; d.slice(0, 7) === month; d = addDays(d, 1)) {
      const spent = totals.get(d) ?? 0;
      // Today isn't over, and before the first expense ever there's nothing to go by.
      const unknown = d >= today || d < first;
      if (spent <= 0 && !unknown) free++;
      const look = spent > 0 ? (spent <= usual * 0.6 ? 'low' : spent <= usual * 1.4 ? 'mid' : 'high') : unknown ? 'ahead' : 'none';
      cells.push({ look, today: d === today });
    }
    return { ready: true, free, spent: dollars(sum), cells };
  });
}

// ——— Envelopes ———

export interface EnvelopesProps {
  ready: boolean;
  /** Why there's nothing to show, when there isn't. */
  note: string;
  items: {
    name: string;
    /** "$38", or how much over. */
    left: string;
    /** "left of $120", or "over $120". */
    of: string;
    /** "$2 a day"; empty when over. */
    perDay: string;
    /** How full it still is, 0–1. */
    share: number;
    color: string;
  }[];
}
const MOST_ENVELOPES = 12;

/** The ones used most lately first. */
export function envelopes(m: MoneyData | null, now: Date): Entry<EnvelopesProps>[] {
  if (!m) return [{ date: now, props: { ready: false, note: 'Open Money to set up your budget', items: [] } }];
  const today = toISODate(now);
  const since = addDays(today, -60);
  const uses = new Map<number, number>();
  for (const e of m.expenses) if (e.date >= since && e.category_id != null && everyday(e)) uses.set(e.category_id, (uses.get(e.category_id) ?? 0) + 1);
  const lines = named([...m.month.lines.spend])
    .filter((l) => l.amount > 0 || l.spent > 0)
    .sort((a, b) => (uses.get(b.category_id) ?? 0) - (uses.get(a.category_id) ?? 0) || b.amount - a.amount)
    .slice(0, MOST_ENVELOPES);
  return daily(now, WEEK, (date, ahead): EnvelopesProps => {
    if (date.slice(0, 7) !== m.month.month) return { ready: false, note: 'New month: open DayBook to start it', items: [] };
    if (lines.length === 0) return { ready: false, note: 'No categories yet', items: [] };
    const daysLeft = Math.max(1, m.month.daysLeft - ahead);
    return {
      ready: true,
      note: '',
      items: lines.map((l) => {
        const over = Math.round(l.left) < 0;
        return {
          name: l.name,
          left: dollars(l.left),
          of: `${over ? 'over' : 'left of'} ${dollars(l.amount)}`,
          perDay: over ? '' : `${dollars(Math.floor(Math.max(0, l.left) / daysLeft))} a day`,
          share: l.amount > 0 ? Math.round(clamp(l.left / l.amount) * 1000) / 1000 : 0,
          color: l.color,
        };
      }),
    };
  });
}

// ——— Bills and payday ———

export interface BillsProps {
  ready: boolean;
  /** Days to payday; -1 when no payday has been set. */
  days: number;
  /** "Fri, Jan 22nd". */
  payday: string;
  /** "$137" due before then, or in the next two weeks. */
  total: string;
  /** How many bills that is. */
  count: number;
  /** The next few, for the Lock Screen. */
  next: { amount: string; name: string; when: string }[];
  /** The days up to payday, today first, to scale. */
  line: {
    kind: 'day' | 'today' | 'bill' | 'payday';
    /** For a bill, 0–1: how big it is beside the others. */
    size: number;
    /** Only where there's room for it. */
    top: string;
    under: string;
    align: 'leading' | 'center' | 'trailing';
  }[];
}
const BILLS_AHEAD = 14;
const MOST_DAYS = 35;
/** About how wide the line is on an iPhone, and how wide a label may be, in points. */
const LINE_WIDTH = 300;
const LABEL_WIDTH = 74;

interface Due {
  date: ISODate;
  name: string;
  amount: number;
}

function billsOn(m: MoneyData, today: ISODate): BillsProps {
  // A payday that's been confirmed is behind us, even today.
  const paid = m.month.paydays.some((p) => p.date === today && p.paycheck);
  const payday = m.pay ? nextPaydayAfter(m.pay.from, m.pay.every, paid ? today : addDays(today, -1)) : null;
  const days = payday ? daysBetween(today, payday) : -1;
  const until = payday ? addDays(payday, -1) : addDays(today, BILLS_AHEAD - 1);
  const due: Due[] =
    until < today
      ? []
      : m.bills
          .flatMap((b) => occurrencesInRange(b.anchor_date, b.frequency, b.interval_count, today, until).map((date) => ({ date, name: b.description.trim(), amount: b.amount })))
          .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount));

  // A day or two past payday, so it isn't the edge of the picture.
  const slots = Math.min(MOST_DAYS, payday ? Math.max(8, days + 3) : BILLS_AHEAD);
  const slot = LINE_WIDTH / slots;
  const half = LABEL_WIDTH / 2;
  // Words near an end start or stop with their own day, the rest sit in the middle of it.
  const side = (i: number) => ((i + 0.5) * slot < half ? 'leading' : (i + 0.5) * slot > LINE_WIDTH - half ? 'trailing' : 'center');
  const middle = (i: number) => ({ leading: i * slot + half, center: (i + 0.5) * slot, trailing: (i + 1) * slot - half })[side(i)];
  const taken: number[] = [];
  const room = (i: number) => taken.every((x) => Math.abs(x - middle(i)) >= LABEL_WIDTH) && taken.push(middle(i)) > 0;

  const byDay = new Map<number, Due[]>();
  for (const d of due) {
    const i = daysBetween(today, d.date);
    byDay.set(i, [...(byDay.get(i) ?? []), d]);
  }
  const sums = new Map([...byDay].map(([i, list]) => [i, cents(list.reduce((n, d) => n + d.amount, 0))]));
  const most = Math.max(1, ...sums.values());
  // Payday gets its words first, then the biggest bills.
  const labelled = new Set<number>();
  if (days >= 0 && room(days)) labelled.add(days);
  for (const [i] of [...sums].sort((a, b) => b[1] - a[1])) if (i < slots && i !== days && room(i)) labelled.add(i);

  const line: BillsProps['line'] = Array.from({ length: slots }, (_, i) => {
    const align = side(i);
    const list = byDay.get(i);
    const say = labelled.has(i);
    if (i === days) return { kind: 'payday', size: 1, top: say ? 'Payday' : '', under: say ? `${weekdayShort(payday!)}, ${shortDate(payday!)}` : '', align };
    if (list) return { kind: 'bill', size: Math.round(Math.sqrt(sums.get(i)! / most) * 100) / 100, top: say ? dollars(sums.get(i)!) : '', under: say ? (list.length > 1 ? `${list[0].name} +${list.length - 1}` : list[0].name) : '', align };
    return { kind: i === 0 ? 'today' : 'day', size: 0, top: '', under: '', align };
  });
  const when = (d: ISODate) => (d === today ? 'today' : d === addDays(today, 1) ? 'tomorrow' : d < addDays(today, 7) ? weekdayShort(d) : shortDate(d));
  return {
    ready: true,
    days,
    payday: payday ? `${weekdayShort(payday)}, ${shortDate(payday)}` : '',
    total: dollars(due.reduce((n, d) => n + d.amount, 0)),
    count: due.length,
    next: due.slice(0, 2).map((d) => ({ amount: dollars(d.amount), name: d.name, when: when(d.date) })),
    line,
  };
}

export function bills(m: MoneyData | null, now: Date): Entry<BillsProps>[] {
  if (!m) return [{ date: now, props: { ready: false, days: -1, payday: '', total: '', count: 0, next: [], line: [] } }];
  return daily(now, WEEK, (date) => billsOn(m, date));
}

// ——— Savings ———

export interface SavingsProps {
  ready: boolean;
  funds: {
    name: string;
    /** "$1,240". */
    amount: string;
    /** "of $2,000"; empty without a target. */
    of: string;
    /** "$760 to go", or "All there". */
    toGo: string;
    /** One for each tenth put away; -1 without a target. */
    coins: number;
  }[];
}
const MOST_FUNDS = 12;

/** The ones nearest to done first, and finished ones last. */
export function savings(m: MoneyData | null, now: Date): Entry<SavingsProps>[] {
  const share = (f: { current_amount: number; target_amount: number }) => (f.target_amount > 0 ? f.current_amount / f.target_amount : 0);
  const rank = (f: { current_amount: number; target_amount: number }) => (share(f) >= 1 ? -1 : share(f));
  const funds = named([...(m?.funds ?? [])])
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, MOST_FUNDS)
    .map((f) => {
      const target = f.target_amount > 0;
      const full = target && share(f) >= 1;
      return {
        name: f.name,
        amount: `${Math.round(f.current_amount) < 0 ? '−' : ''}${dollars(f.current_amount)}`,
        of: target ? `of ${dollars(f.target_amount)}` : '',
        toGo: !target ? '' : full ? 'All there' : `${dollars(Math.ceil(f.target_amount - f.current_amount))} to go`,
        // The first coin shows as soon as there's anything in it, the last only when it's full.
        coins: !target ? -1 : full ? 10 : f.current_amount > 0 ? Math.max(1, Math.min(9, Math.floor(share(f) * 10))) : 0,
      };
    });
  return [{ date: now, props: { ready: !!m, funds } }];
}
