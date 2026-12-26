// The cropped pictures on Home's tiles. Each shows a bit of the real thing inside, in its tile's colors.
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';

import { font } from '../ui/fonts';

/** Every picture is drawn on a 200 × 150 sheet. */
export const PICTURE_RATIO = 150 / 200;

export interface DayCell {
  key: string;
  day: number;
  isToday: boolean;
  /** What the day has, if anything. */
  has?: 'plan' | 'birthday';
}

/** Four weeks of days around today, on the orange tile; days with a plan are light. */
export function PlanPicture({ cells, width }: { cells: DayCell[]; width: number }) {
  return (
    <Svg width={width} height={width * PICTURE_RATIO} viewBox="0 0 200 150">
      {cells.map((c, i) => {
        const x = (i % 5) * 41;
        const y = Math.floor(i / 5) * 41;
        const fill = c.isToday ? '#16181C' : c.has === 'birthday' ? '#FFE08A' : c.has ? '#FFF3EA' : '#FFB184';
        return (
          <G key={c.key}>
            <Rect x={x} y={y} width={34} height={34} rx={11} fill={fill} />
            {c.isToday ? (
              <SvgText x={x + 17} y={y + 23} textAnchor="middle" fontFamily={font('display', 700)} fontSize={17} fill="#FFFFFF">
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

/** The budget's gauge over a coin, on the green tile. The lit share is what's left to spend this month. */
export function MoneyPicture({ left, width }: { left: number; width: number }) {
  // Something left always lights at least one.
  const lit = left > 0 ? Math.max(1, Math.round(left * TICKS)) : 0;
  return (
    <Svg width={width} height={width * PICTURE_RATIO} viewBox="0 0 200 150">
      {Array.from({ length: TICKS }, (_, i) => (
        <Rect key={i} x={92.5} y={14} width={15} height={34} rx={7.5} fill={i < lit ? '#7FE0B0' : '#2C6B4A'} transform={`rotate(${-SWEEP / 2 + (i * SWEEP) / (TICKS - 1)} 100 112)`} />
      ))}
      <Circle cx={100} cy={112} r={30} fill="#F2B04A" />
      <Circle cx={100} cy={112} r={21} fill="none" stroke="#D98F1F" strokeWidth={3.5} />
    </Svg>
  );
}
