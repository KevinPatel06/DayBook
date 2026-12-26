import { DEFAULT_CATEGORIES, categoryOf, cleanRemind, daysAhead, deleteCategory, nameProblem, pickable, remindLabel, saveCategory } from './categories';
import { emptyState } from './template';

const names = (s: ReturnType<typeof emptyState>) => s.settings.planCategories.map((c) => c.name);

test('a new category goes before Other, and can be renamed and recolored', () => {
  const made = saveCategory(emptyState(), { name: '  Date   night ', color: 'red', remind: [1, 3, 3] });
  expect(names(made.state)).toEqual(['Lunch', 'Dinner', 'Hangout', 'Date night', 'Other']);
  expect(categoryOf(made.state.settings.planCategories, made.id)).toMatchObject({ color: 'red', remind: [3, 1] });
  const changed = saveCategory(made.state, { name: 'Dates', color: 'pink', remind: [] }, made.id);
  expect(names(changed.state)).toEqual(['Lunch', 'Dinner', 'Hangout', 'Dates', 'Other']);
});

test('names must be there and different', () => {
  expect(nameProblem(DEFAULT_CATEGORIES, '  ')).toBe('Give it a name');
  expect(nameProblem(DEFAULT_CATEGORIES, 'dinner')).toBe('You already have dinner');
  expect(nameProblem(DEFAULT_CATEGORIES, 'Dinner', 'dinner')).toBeNull();
  const s = emptyState();
  expect(saveCategory(s, { name: 'Lunch', color: 'red', remind: [] }).state).toBe(s);
});

test('plans of a deleted category count as Other, which itself stays', () => {
  const s = deleteCategory(emptyState(), 'hangout');
  expect(names(s)).toEqual(['Lunch', 'Dinner', 'Other']);
  expect(categoryOf(s.settings.planCategories, 'hangout').id).toBe('other');
  expect(deleteCategory(s, 'other')).toBe(s);
  expect(pickable(s.settings.planCategories).map((c) => c.id)).toEqual(['lunch', 'dinner']);
});

test('changing one state never touches the defaults', () => {
  saveCategory(emptyState(), { name: 'Lunch!', color: 'red', remind: [5] }, 'lunch');
  expect(emptyState().settings.planCategories[0]).toMatchObject({ name: 'Lunch', remind: [] });
});

test('days ahead read in plain words', () => {
  expect(cleanRemind([0, 7, 1, 7, 99, -1])).toEqual([7, 1, 0]);
  expect([1, 3, 7, 14, 10].map(daysAhead)).toEqual(['1 day', '3 days', '1 week', '2 weeks', '10 days']);
  expect([[], [0], [1], [7, 1], [3, 1, 0]].map(remindLabel)).toEqual([
    'No reminder',
    'That day',
    '1 day before',
    '1 week and 1 day before',
    '3 days and 1 day before and that day',
  ]);
});
