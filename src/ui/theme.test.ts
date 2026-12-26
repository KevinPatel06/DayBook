import { CATEGORY_COLORS } from '../domain/categories';
import { emptyState } from '../domain/template';
import type { Settings } from '../domain/types';
import { DARK, LIGHT, planTint, resolveTheme } from './theme';

const base = emptyState().settings;
const with_ = (p: Partial<Settings>): Settings => ({ ...base, ...p });

test('the default is the light Bento look', () => {
  const t = resolveTheme(base, 'light');
  expect(t).toMatchObject({ bg: '#E9EBEE', card: '#FFFFFF', ink: '#16181C', accent: '#FF8A4C', ringInk: '#1F1300', dark: false });
  expect(t.nowChip).toBe('#F2B04A');
});

test('the dark look applies only when the switch is on and the phone is dark', () => {
  expect(resolveTheme(with_({ charcoalInDark: true }), 'dark')).toBe(DARK);
  expect(resolveTheme(with_({ charcoalInDark: true }), 'light')).toBe(LIGHT);
  expect(resolveTheme(with_({ charcoalInDark: false }), 'dark')).toBe(LIGHT);
  expect(resolveTheme(with_({ charcoalInDark: true }), null)).toBe(LIGHT);
});

test('both looks define every token', () => {
  expect(Object.keys(DARK).sort()).toEqual(Object.keys(LIGHT).sort());
});

test('every category color has its own tint, readable in both looks', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const t of [LIGHT, DARK]) {
    const tints = CATEGORY_COLORS.map((c) => planTint(c, t));
    expect(new Set(tints).size).toBe(CATEGORY_COLORS.length);
    for (const tint of tints) {
      expect(contrast(tint.ink, tint.bg)).toBeGreaterThan(4.5);
      expect(contrast(tint.dot, t.card)).toBeGreaterThan(3);
    }
  }
  expect(planTint('blue', LIGHT)).toBe(LIGHT.tint.other);
});
