// The cropped pictures on Home's tiles. Each shows a bit of the real thing inside.
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';

import type { CardKind } from '../domain/week';
import { font } from '../ui/fonts';
import type { Theme } from '../ui/theme';

/** Every picture is drawn on a 200 × 150 sheet. */
export const PICTURE_RATIO = 150 / 200;
const empty = (t: Theme) => (t.dark ? '#33373E' : '#E3E6EA');
const LIGHT_DAY: Partial<Record<CardKind, string>> = { lunch: '#FBE0B5', dinner: '#FBE0B5', hangout: '#CDEBD9', birthday: '#FBD5E4' };
const DARK_DAY: Partial<Record<CardKind, string>> = { lunch: '#7A5A22', dinner: '#7A5A22', hangout: '#2F6B49', birthday: '#7D3353' };

export interface DayCell {
  key: string;
  day: number;
  isToday: boolean;
  kind?: CardKind;
}

/** Four weeks of days around today; days with a plan are colored. */
export function PlanPicture({ cells, width, t }: { cells: DayCell[]; width: number; t: Theme }) {
  return (
    <Svg width={width} height={width * PICTURE_RATIO} viewBox="0 0 200 150">
      {cells.map((c, i) => {
        // The last column runs off the tile's edge: there's more month over there.
        const x = 12 + (i % 5) * 41;
        const y = Math.floor(i / 5) * 41;
        const kindColor = c.kind ? ((t.dark ? DARK_DAY : LIGHT_DAY)[c.kind] ?? (t.dark ? '#33498A' : '#D3DFFE')) : empty(t);
        return (
          <G key={c.key}>
            <Rect x={x} y={y} width={34} height={34} rx={11} fill={c.isToday ? t.accent : kindColor} />
            {c.isToday ? (
              <SvgText x={x + 17} y={y + 23} textAnchor="middle" fontFamily={font('display', 700)} fontSize={17} fill={t.ringInk}>
                {c.day}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

const TICKS = 13;
const SWEEP = 216;

/** The budget's gauge over a coin. The lit share is what's left to spend this month. */
export function MoneyPicture({ left, width, t }: { left: number; width: number; t: Theme }) {
  const lit = Math.round(left * TICKS);
  const on = t.dark ? '#4FB583' : '#2F7A50';
  return (
    <Svg width={width} height={width * PICTURE_RATIO} viewBox="-3 0 208 156">
      {Array.from({ length: TICKS }, (_, i) => (
        <Rect
          key={i}
          x={92.5}
          y={10}
          width={15}
          height={36}
          rx={7.5}
          fill={i < lit ? on : empty(t)}
          transform={`rotate(${-SWEEP / 2 + (i * SWEEP) / (TICKS - 1)} 100 112)`}
        />
      ))}
      <Circle cx={100} cy={112} r={30} fill="#F2B04A" />
      <Circle cx={100} cy={112} r={21} fill="none" stroke="#D98F1F" strokeWidth={3.5} />
    </Svg>
  );
}
