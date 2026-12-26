import { readFileSync } from 'node:fs';

import config, { WIDGETS } from './app.config';

const build = (env: Record<string, string | undefined>) => {
  const saved = process.env.BUILD_NUMBER;
  if (env.BUILD_NUMBER === undefined) delete process.env.BUILD_NUMBER; else process.env.BUILD_NUMBER = env.BUILD_NUMBER;
  const out = config({ config: {} } as any);
  if (saved === undefined) delete process.env.BUILD_NUMBER; else process.env.BUILD_NUMBER = saved;
  return out;
};

test('identity is stable', () => {
  const c = build({});
  expect(c.name).toBe('DayBook');
  expect(c.slug).toBe('daybook');
  expect(c.ios?.bundleIdentifier).toBe('com.kevinpatel.daybook');
});

test('buildNumber comes from BUILD_NUMBER, defaulting to "1"', () => {
  expect(build({ BUILD_NUMBER: '42' }).ios?.buildNumber).toBe('42');
  expect(build({}).ios?.buildNumber).toBe('1');
});

test('calendar permission is configured, and notifications are local only', () => {
  const plugins = JSON.stringify(build({}).plugins);
  expect(plugins).toContain('expo-calendar');
  expect(plugins).toContain('Centralized');
  expect(plugins).toContain('["expo-notifications",{"enableRemoteNotifications":false}]');
});

test('the app runs on Expo Router with bundled fonts and the time picker', () => {
  const c = build({});
  expect(c.scheme).toBe('daybook');
  const names = (c.plugins ?? []).map((p) => (Array.isArray(p) ? p[0] : p));
  expect(names).toEqual(expect.arrayContaining(['expo-router', 'expo-font', '@react-native-community/datetimepicker']));
});

test('every widget points at the file that makes it, and shares the app group', () => {
  const [, options] = build({}).plugins!.find((p) => p[0] === 'expo-widgets') as [string, any];
  expect(options.groupIdentifier).toBe('group.com.kevinpatel.daybook');
  for (const w of WIDGETS) {
    const code = readFileSync(w.ios.initialLayout, 'utf8');
    expect(code).toMatch(new RegExp(`createWidget<\\w+(, \\{.*\\})?>\\('${w.name}', `));
  }
});
