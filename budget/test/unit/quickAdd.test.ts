import { describe, it, expect } from 'vitest';
import { parseQuickAdd, type QuickAddContext } from '../../shared/quickAdd';

// 2026-10-22 is a Thursday.
const ctx: QuickAddContext = {
  today: '2026-10-22',
  categories: [
    { id: 1, name: 'Groceries' },
    { id: 2, name: 'Dining' },
    { id: 3, name: 'Gas' },
    { id: 4, name: 'Transport' },
    { id: 9, name: 'Other' },
  ],
  history: [{ description: 'Esso', category_id: 3 }],
};

describe('parseQuickAdd', () => {
  it('splits a sentence into several expenses with guessed categories', () => {
    expect(parseQuickAdd('coffee 5, gas 50', ctx)).toMatchObject([
      { description: 'Coffee', amount: 5, date: '2026-10-22', category_id: 2 },
      { description: 'Gas', amount: 50, date: '2026-10-22', category_id: 3 },
    ]);
  });

  it('learns categories from history and reads "yesterday"', () => {
    expect(parseQuickAdd('Esso 40 yesterday', ctx)[0]).toMatchObject({
      description: 'Esso',
      amount: 40,
      date: '2026-10-21',
      category_id: 3,
    });
  });

  it('reads dollar amounts with thousands separators', () => {
    expect(parseQuickAdd('$1,234.56 rent', ctx)[0]).toMatchObject({
      amount: 1234.56,
      description: 'Rent',
    });
  });

  it('takes the last standalone number when there is no dollar sign', () => {
    expect(parseQuickAdd('7-eleven 12', ctx)[0]).toMatchObject({ description: '7-eleven', amount: 12 });
    expect(parseQuickAdd('2 coffees 9', ctx)[0]).toMatchObject({ description: '2 coffees', amount: 9 });
  });

  it('prefers a $ token over a later bare number', () => {
    expect(parseQuickAdd('$15 gift for 2', ctx)[0]).toMatchObject({ amount: 15, description: 'Gift for 2' });
  });

  it('reads weekday names as the most recent such day', () => {
    expect(parseQuickAdd('uber 18.40 monday', ctx)[0]).toMatchObject({
      date: '2026-10-19',
      amount: 18.4,
      category_id: 4,
    });
    expect(parseQuickAdd('lunch 9 thursday', ctx)[0].date).toBe('2026-10-22');
  });

  it('reads "N days ago" without taking N as the amount', () => {
    expect(parseQuickAdd('lunch 12 3 days ago', ctx)[0]).toMatchObject({ date: '2026-10-19', amount: 12 });
  });

  it('reads month-day dates without taking the day as the amount', () => {
    expect(parseQuickAdd('no frills 41.15 oct 3', ctx)[0]).toMatchObject({
      date: '2026-10-03',
      amount: 41.15,
      category_id: 1,
      description: 'No frills',
    });
    expect(parseQuickAdd('books 20 10/3', ctx)[0].date).toBe('2026-10-03');
  });

  it.each([
    ['concert 80 jan 15', '2027-01-15'],
    ['concert 80 15 jan', '2027-01-15'],
    ['concert 80 1/15', '2027-01-15'],
    ['concert 80 january 1st', '2027-01-01'],
    ['concert 80 dec 30', '2026-12-30'],
    ['concert 80 dec 25', '2026-12-25'],
    ['concert 80 sept 9', '2026-09-09'],
  ])('puts a month and day in the closest year: "%s"', (text, date) => {
    expect(parseQuickAdd(text, { ...ctx, today: '2026-12-28' })[0]).toMatchObject({ description: 'Concert', amount: 80, date });
  });

  it('looks back over New Year too, and only at leap years for Feb 29', () => {
    expect(parseQuickAdd('gift 20 dec 30', { ...ctx, today: '2027-01-02' })[0].date).toBe('2026-12-30');
    expect(parseQuickAdd('gift 20 feb 29', { ...ctx, today: '2027-12-01' })[0].date).toBe('2028-02-29');
    expect(parseQuickAdd('gift feb 29', { ...ctx, today: '2026-06-01' })[0].date).toBe('2026-06-01');
  });

  // 2026-12-28 is a Monday.
  it.each([
    ['concert 80 tomorrow', '2026-12-29'],
    ['concert 80 this friday', '2027-01-01'],
    ['concert 80 next friday', '2027-01-08'],
    ['concert 80 next mon', '2027-01-04'],
    ['concert 80 next week', '2027-01-04'],
    ['concert 80 next month', '2027-01-01'],
    ['concert 80 in 3 weeks', '2027-01-18'],
    ['concert in 2 months 80', '2027-02-28'],
    ['concert 80 friday', '2026-12-25'],
  ])('reads a day ahead, and leaves it out of the name: "%s"', (text, date) => {
    expect(parseQuickAdd(text, { ...ctx, today: '2026-12-28' })[0]).toMatchObject({ description: 'Concert', amount: 80, date });
  });

  it('only takes a whole month name as a month', () => {
    expect(parseQuickAdd('market 12', ctx)[0]).toMatchObject({ description: 'Market', amount: 12, date: ctx.today });
    expect(parseQuickAdd('decaf 5', ctx)[0]).toMatchObject({ description: 'Decaf', amount: 5, date: ctx.today });
  });

  it('leaves the amount empty when none is given', () => {
    expect(parseQuickAdd('coffee', ctx)[0]).toMatchObject({ amount: null, description: 'Coffee' });
  });

  it('ignores empty items and supports "and"', () => {
    expect(parseQuickAdd('coffee 5,, ', ctx)).toHaveLength(1);
    expect(parseQuickAdd('coffee 5 and gas 50', ctx)).toHaveLength(2);
    expect(parseQuickAdd('   ', ctx)).toEqual([]);
  });

  it('survives a day that does not exist', () => {
    expect(() => parseQuickAdd('gift feb 31', ctx)).not.toThrow();
    expect(parseQuickAdd('gift feb 31', ctx)[0].date).toBe(ctx.today);
  });

  it('falls back to "Other" when nothing matches', () => {
    expect(parseQuickAdd('mystery 5', ctx)[0].category_id).toBe(9);
  });

  it('leaves the category empty when there is no "Other"', () => {
    const noOther = { ...ctx, categories: ctx.categories.filter((c) => c.id !== 9) };
    expect(parseQuickAdd('mystery 5', noOther)[0].category_id).toBeNull();
  });
});
