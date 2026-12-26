// What a plan can be. Each category has a name, a color, and its own days ahead to be reminded.
import { listJoin } from '../lib/format';
import { newId } from '../lib/id';
import type { AppState, CategoryColor, PlanCategory, PlanKind } from './types';

/** Where plans without a category go. It can't be deleted. */
export const OTHER: PlanKind = 'other';

export const DEFAULT_CATEGORIES: PlanCategory[] = [
  { id: 'lunch', name: 'Lunch', color: 'amber', remind: [] },
  { id: 'dinner', name: 'Dinner', color: 'amber', remind: [] },
  { id: 'hangout', name: 'Hangout', color: 'green', remind: [1] },
  { id: OTHER, name: 'Other', color: 'blue', remind: [1] },
];

export const CATEGORY_COLORS: CategoryColor[] = ['green', 'amber', 'red', 'pink', 'purple', 'blue', 'teal'];

/** The most days ahead a reminder can be: plans reach 8 weeks out. */
export const MAX_REMIND_DAYS = 60;

export function categoryOf(categories: PlanCategory[], kind: PlanKind): PlanCategory {
  return categories.find((c) => c.id === kind) ?? categories.find((c) => c.id === OTHER) ?? DEFAULT_CATEGORIES[3];
}

/** The ones to pick from on the plan sheet: picking none is "Other". */
export const pickable = (categories: PlanCategory[]): PlanCategory[] => categories.filter((c) => c.id !== OTHER);

/** Whole days within range, no doubles, furthest first. */
export function cleanRemind(days: number[]): number[] {
  const ok = days.map(Math.round).filter((d) => d >= 0 && d <= MAX_REMIND_DAYS);
  return [...new Set(ok)].sort((a, b) => b - a);
}

const clean = (name: string) => name.trim().replace(/\s+/g, ' ');

/** Why a name can't be used, or null when it can. */
export function nameProblem(categories: PlanCategory[], name: string, id?: PlanKind): string | null {
  const n = clean(name);
  if (!n) return 'Give it a name';
  return categories.some((c) => c.id !== id && c.name.toLowerCase() === n.toLowerCase()) ? `You already have ${n}` : null;
}

const withCategories = (s: AppState, planCategories: PlanCategory[]): AppState => ({ ...s, settings: { ...s.settings, planCategories } });

export type CategoryDraft = Omit<PlanCategory, 'id'>;

/** Adds one, or changes the one with this id. Unchanged if the name can't be used. */
export function saveCategory(s: AppState, draft: CategoryDraft, id?: PlanKind): { state: AppState; id: PlanKind } {
  const all = s.settings.planCategories;
  if (nameProblem(all, draft.name, id)) return { state: s, id: id ?? OTHER };
  const next: PlanCategory = { id: id ?? newId(), name: clean(draft.name), color: draft.color, remind: cleanRemind(draft.remind) };
  if (id) return { state: withCategories(s, all.map((c) => (c.id === id ? next : c))), id };
  // New ones go before Other, which stays last.
  const at = all.findIndex((c) => c.id === OTHER);
  const list = at < 0 ? [...all, next] : [...all.slice(0, at), next, ...all.slice(at)];
  return { state: withCategories(s, list), id: next.id };
}

/** Its plans stay, and count as Other from then on. */
export function deleteCategory(s: AppState, id: PlanKind): AppState {
  if (id === OTHER) return s;
  return withCategories(s, s.settings.planCategories.filter((c) => c.id !== id));
}

/** "1 day", "1 week", "10 days". */
export function daysAhead(n: number): string {
  if (n > 0 && n % 7 === 0) return n === 7 ? '1 week' : `${n / 7} weeks`;
  return n === 1 ? '1 day' : `${n} days`;
}

/** "1 week and 1 day before", "1 day before and that day", "No reminder". */
export function remindLabel(days: number[]): string {
  const before = days.filter((d) => d > 0).map(daysAhead);
  const parts = [before.length ? `${listJoin(before)} before` : '', days.includes(0) ? 'that day' : ''].filter(Boolean);
  const text = parts.join(' and ') || 'No reminder';
  return text[0].toUpperCase() + text.slice(1);
}
