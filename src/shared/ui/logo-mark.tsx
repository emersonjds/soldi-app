import Svg, { Circle } from "react-native-svg";

const DOTS = [
  { cx: 70, cy: 16, r: 6, color: "#f2d38a" },
  { cx: 52, cy: 30, r: 8, color: "#f2b48c" },
  { cx: 59, cy: 50, r: 10, color: "#8cc5b0" },
  { cx: 74, cy: 69, r: 11.5, color: "#5fa894" },
  { cx: 38, cy: 80, r: 14, color: "#357a6d" },
] as const;

type LogoMarkProps = {
  size?: number;
};

/** The five-dot Soldi brand mark, ported 1:1 from web/src/shared/ui/logo-mark.tsx. */
export const LogoMark = ({ size = 48 }: LogoMarkProps) => (
  <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden>
    {DOTS.map(({ cx, cy, r, color }) => (
      <Circle key={cx} cx={cx} cy={cy} r={r} fill={color} />
    ))}
  </Svg>
);
