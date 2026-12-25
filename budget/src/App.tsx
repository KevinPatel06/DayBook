import { useTheme } from './lib/theme';
import PhoneApp from './phone/PhoneApp';

export default function App() {
  const { ready } = useTheme();
  // Hold the first paint until settings load, so the look doesn't flash.
  return ready ? <PhoneApp /> : null;
}
