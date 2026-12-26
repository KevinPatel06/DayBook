import { type Moment, fingerprint, stillGood } from './shown';

const HOUR = 3_600_000;
const days = (from: number, looks: string): Moment[] => [...looks].map((look, i) => [from + i * 24 * HOUR, look]);

test('a fingerprint tells contents apart', () => {
  expect(fingerprint({ a: 1 })).toBe(fingerprint({ a: 1 }));
  expect(fingerprint({ a: 1 })).not.toBe(fingerprint({ a: 2 }));
});

test('opening DayBook again later changes nothing, so nothing is redrawn', () => {
  const had = days(0, 'abcdefg');
  const later = 5 * HOUR;
  const next: Moment[] = [[later, 'a'], ...had.slice(1)];
  expect(stillGood(had, next, later)).toBe(true);
});

test('the next day too, while it has enough days left', () => {
  const had = days(0, 'abcdefg');
  const nextDay = 30 * HOUR;
  const next = (n: number): Moment[] => [[n, 'abcdefghijklmn'[Math.floor(n / 24 / HOUR)]], ...days(0, 'abcdefghijklmn').filter(([at]) => at > n).slice(0, 6)];
  expect(stillGood(had, next(nextDay), nextDay)).toBe(true);
  const fifthDay = 4 * 24 * HOUR + HOUR;
  expect(stillGood(had, next(fifthDay), fifthDay)).toBe(false);
});

test('a change now, later, or in when it happens is redrawn', () => {
  const had = days(0, 'abc');
  expect(stillGood(had, days(0, 'xbc'), 0)).toBe(false);
  expect(stillGood(had, days(0, 'abx'), 0)).toBe(false);
  expect(stillGood(had, [[0, 'a'], [20 * HOUR, 'b'], [48 * HOUR, 'c']], 0)).toBe(false);
  expect(stillGood(undefined, had, 0)).toBe(false);
});

test('a widget with one look stays as long as it looks the same', () => {
  expect(stillGood([[0, 'a']], [[90 * HOUR, 'a']], 90 * HOUR)).toBe(true);
  expect(stillGood([[0, 'a']], [[90 * HOUR, 'b']], 90 * HOUR)).toBe(false);
});
