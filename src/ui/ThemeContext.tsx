import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '../data/StoreContext';
import { type Theme, resolveTheme } from './theme';

export function useTheme(): Theme {
  const settings = useSettings();
  const scheme = useColorScheme();
  return useMemo(() => resolveTheme(settings, scheme), [settings, scheme]);
}
