import { useLocation } from 'react-router-dom';
import { House } from 'lucide-react';
import { cn } from '@/lib/utils';
import { goHome } from '@/platform';
import { TAB_PATHS } from '../TabBar';

/**
 * Back to DayBook's home, pinned beside the light/dark switch on the three main
 * tabs. Pushed screens have their own back button in that row.
 */
export default function HomeButton() {
  const { pathname } = useLocation();
  const visible = TAB_PATHS.includes(pathname);
  return (
    <button
      onClick={goHome}
      aria-label="DayBook home"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={cn(
        'press [--dip:0.9] fixed z-40 w-10 h-10 rounded-full grid place-items-center border border-border bg-surface-2/85 backdrop-blur-md text-content shadow-soft transition-opacity duration-200',
        !visible && 'opacity-0 pointer-events-none'
      )}
      style={{ top: 'calc(env(safe-area-inset-top) + 1rem)', right: 'calc(max(1rem, 50vw - 17rem) + 3rem)' }}
    >
      <House size={18} strokeWidth={2.2} />
    </button>
  );
}
