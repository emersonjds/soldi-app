import Svg, { Circle } from "react-native-svg";
import { useCSSVariable } from "uniwind";

const DOTS = [
  { cx: 70, cy: 16, r: 6 },
  { cx: 52, cy: 30, r: 8 },
  { cx: 59, cy: 50, r: 10 },
  { cx: 74, cy: 69, r: 11.5 },
  { cx: 38, cy: 80, r: 14 },
] as const;

const DOT_COLORS = ["--color-logo-1", "--color-logo-2", "--color-logo-3", "--color-logo-4", "--color-logo-5"] as const;

type LogoMarkProps = {
  size?: number;
};

/** The five-dot Soldi brand mark, ported 1:1 from web/src/shared/ui/logo-mark.tsx. */
export const LogoMark = ({ size = 48 }: LogoMarkProps) => {
  const colors = useCSSVariable([...DOT_COLORS]);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden>
      {DOTS.map(({ cx, cy, r }, index) => (
        <Circle key={cx} cx={cx} cy={cy} r={r} fill={String(colors[index])} />
      ))}
    </Svg>
  );
};
