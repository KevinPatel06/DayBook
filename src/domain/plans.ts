// Plans made in the app (spec §3.5): quick picks, the 8-week window, add, edit, delete.
import { addDays, weekStartOf } from '../lib/dates';
import { newId } from '../lib/id';
import { OTHER, pickable } from './categories';
import { dayRecordFor, planEnd } from './day';
import type { AppState, ISODate, Plan, PlanAlert, PlanCategory, PlanKind, PlanMove, When } from './types';

/** The time a category usually happens, filled in when it's picked. The owner's own categories have none. */
const USUAL_WHEN: Record<PlanKind, When | undefined> = {
  lunch: { kind: 'block', block: 'afternoon' },
  dinner: { kind: 'block', block: 'evening' },
  hangout: { kind: 'block', block: 'evening' },
};

/** The alert choices on the plan sheet, all at 9 AM. */
export const PLAN_ALERTS: { id: PlanAlert | null; label: string }[] = [
  { id: null, label: 'None' },
  { id: 'dayOf', label: 'Same day' },
  { id: 'dayBefore', label: 'Day before' },
  { id: 'twoDaysBefore', label: '2 days before' },
];

/** This week plus 8 more. */
export const PLAN_WINDOW_DAYS = 63;

export interface PlanDraft {
  /** The owner's name for it ("Dinner with Sam"). Blank uses the kind's name. */
  title: string;
  kind: PlanKind;
  /** First day. */
  date: ISODate;
  /** Last day; the same as `date` for a one-day plan. */
  endDate: ISODate;
  when: When | null;
  note: string;
  addToCalendar: boolean;
  /** The 9 AM alert on the iPhone event, or null for none. */
  alert: PlanAlert | null;
  fromNoteId?: string;
}

/** New plans get a 9 AM alert on the day. */
export function newDraft(date: ISODate, title = ''): PlanDraft {
  return { title, kind: OTHER, date, endDate: date, when: null, note: '', addToCalendar: true, alert: 'dayOf' };
}

export function draftFromPlan(p: Plan): PlanDraft {
  return {
    title: p.title,
    kind: p.kind,
    date: p.date,
    endDate: planEnd(p),
    when: p.when,
    note: p.note,
    addToCalendar: p.addToCalendar,
    alert: p.alert ?? null,
    ...(p.fromNoteId ? { fromNoteId: p.fromNoteId } : {}),
  };
}

const sameWhen = (a: When | null, b: When) => !!a && JSON.stringify(a) === JSON.stringify(b);

/**
 * Picks a category. The name stays as typed. Tapping the selected one again clears it (an "other" plan).
 * The category's usual time is filled in when no time was picked yet, or when the time was the last one's default.
 */
export function pickKind(d: PlanDraft, kind: PlanKind): PlanDraft {
  if (d.kind === kind) return { ...d, kind: OTHER };
  const prev = USUAL_WHEN[d.kind];
  const keepTime = d.when !== null && !(prev && sameWhen(d.when, prev));
  return { ...d, kind, when: keepTime ? d.when : (USUAL_WHEN[kind] ?? d.when) };
}

/** The name doesn't change the kind. */
export function typeTitle(d: PlanDraft, text: string): PlanDraft {
  return { ...d, title: text };
}

/** What a plan is saved as: its name, or "Dinner" when only the category was picked. */
export function draftTitle(d: PlanDraft, categories: PlanCategory[]): string {
  return d.title.trim() || (pickable(categories).find((c) => c.id === d.kind)?.name ?? '');
}

/** The first tap on the day strip when no day was chosen on purpose yet: it moves the plan there, keeping it one day. */
export function moveToDay(d: PlanDraft, date: ISODate): PlanDraft {
  return { ...d, date, endDate: date };
}

/**
 * Tap a day on the day strip. One day picked and a later one tapped: the plan runs from the first to that day.
 * Anything else starts over on the tapped day.
 */
export function pickDay(d: PlanDraft, date: ISODate): PlanDraft {
  if (d.endDate === d.date && date > d.date) return { ...d, endDate: date };
  return { ...d, date, endDate: date };
}

export function planWindow(today: ISODate): { first: ISODate; last: ISODate } {
  const first = weekStartOf(today);
  return { first, last: addDays(first, PLAN_WINDOW_DAYS - 1) };
}

/** `was` is the plan being edited: one that already began keeps its days, so its note or last day can still change. */
export function canSavePlan(d: PlanDraft, today: ISODate, categories: PlanCategory[], was?: Plan): boolean {
  if (!draftTitle(d, categories) || !d.when) return false;
  // A long plan can end in the morning of its last day, before the time it started on the first.
  if (d.when.kind === 'range' && d.when.end <= d.when.start && d.endDate === d.date) return false;
  const { first, last } = planWindow(today);
  const startOk = d.date >= first || d.date === was?.date;
  const endOk = d.endDate <= last || (!!was && d.endDate === planEnd(was));
  return startOk && endOk && d.endDate >= d.date;
}

/** Create a plan, or update one in place (keeping its id, creation time and iPhone event). */
export function savePlan(s: AppState, d: PlanDraft, now: Date, id?: string): { state: AppState; id: string } {
  if (!d.when) throw new Error('A plan needs a time');
  const existing = id ? s.plans[id] : undefined;
  const planId = existing?.id ?? newId();
  const stamp = now.toISOString();
  const noteChanged = d.note.trim() !== '' && d.note !== (existing?.note ?? '');
  const plan: Plan = {
    id: planId,
    title: draftTitle(d, s.settings.planCategories),
    date: d.date,
    ...(d.endDate > d.date ? { endDate: d.endDate } : {}),
    when: d.when,
    kind: d.kind,
    note: d.note,
    addToCalendar: d.addToCalendar,
    ...(d.alert ? { alert: d.alert } : {}),
    createdAt: existing?.createdAt ?? stamp,
    ...(existing?.calendarEventId ? { calendarEventId: existing.calendarEventId } : {}),
    ...(noteChanged ? { noteUpdatedAt: stamp } : existing?.noteUpdatedAt ? { noteUpdatedAt: existing.noteUpdatedAt } : {}),
    ...(d.fromNoteId ? { fromNoteId: d.fromNoteId } : {}),
  };
  let notes = s.notes;
  if (!existing && d.fromNoteId && s.notes[d.fromNoteId]) {
    notes = { ...s.notes, [d.fromNoteId]: { ...s.notes[d.fromNoteId], turnedInto: { kind: 'plan', id: planId } } };
  }
  return { state: { ...s, plans: { ...s.plans, [planId]: plan }, notes }, id: planId };
}

export function deletePlan(s: AppState, id: string): AppState {
  if (!s.plans[id]) return s;
  const plans = { ...s.plans };
  delete plans[id];
  return { ...s, plans };
}

// ——— Standing plans, moved to another day for one week only (the routine stays the same) ———

/** Where a standing plan sits this week: its usual date, or the date it was moved to. */
export function standingPlanDate(s: AppState, from: ISODate, planId: string): ISODate {
  return Object.values(s.planMoves).find((m) => m.fromDate === from && m.planId === planId)?.toDate ?? from;
}

/** The days a standing plan can move to: the rest of its week from today on, never a past day. Empty if it already happened. */
export function standingPlanTargets(s: AppState, from: ISODate, planId: string, today: ISODate): ISODate[] {
  const at = standingPlanDate(s, from, planId);
  if (at < today || !dayRecordFor(s, from).plans.some((p) => p.id === planId)) return [];
  const monday = weekStartOf(from);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => d >= today && d !== at);
}

/** Show a standing plan on `to` for its week only. Moving it back to its usual day undoes the move. */
export function moveStandingPlan(s: AppState, from: ISODate, planId: string, to: ISODate, today: ISODate, now: Date): AppState {
  if (!standingPlanTargets(s, from, planId, today).includes(to)) return s;
  const planMoves = { ...s.planMoves };
  const existing = Object.values(planMoves).find((m) => m.fromDate === from && m.planId === planId);
  if (existing) delete planMoves[existing.id];
  if (to !== from) {
    const id = existing?.id ?? newId();
    const move: PlanMove = { id, planId, fromDate: from, toDate: to, at: now.toISOString() };
    planMoves[id] = move;
  }
  return { ...s, planMoves };
}
