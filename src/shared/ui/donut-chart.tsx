import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { useCSSVariable } from "uniwind";

export type DonutSlice = { key: string; color: string; weight: number; onPress?: () => void };

const SIZE = 240;
const RADIUS = 78;
const STROKE = 20;
const GAP = 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CATEGORY_COLOR = /^cat-\d+$/;

const variableOf = (color: string) => (CATEGORY_COLOR.test(color) ? `--color-${color}` : "--color-muted-foreground");

/** Ring of weighted arcs (category colors `cat-1`…`cat-24`) around `children`; arcs are decorative for screen readers. */
export const DonutChart = ({
  slices,
  selectedKey,
  children,
}: {
  slices: DonutSlice[];
  selectedKey?: string;
  children: ReactNode;
}) => {
  const drawn = slices.filter((slice) => slice.weight > 0);
  const [track, ...colors] = useCSSVariable(["--color-muted", ...drawn.map((slice) => variableOf(slice.color))]);
  const total = drawn.reduce((sum, slice) => sum + slice.weight, 0);
  const gap = drawn.length > 1 ? GAP : 0;
  const starts = drawn.map((_slice, index) =>
    drawn.slice(0, index).reduce((sum, previous) => sum + (previous.weight / total) * CIRCUMFERENCE, 0),
  );

  return (
    <View style={{ width: SIZE, height: SIZE }} className="items-center justify-center">
      <Svg width={SIZE} height={SIZE} viewBox="0 0 200 200" accessibilityElementsHidden>
        <G rotation={-90} origin="100, 100">
          <Circle cx={100} cy={100} r={RADIUS} fill="none" stroke={String(track)} strokeWidth={STROKE} />
          {drawn.map((slice, index) => (
            <Circle
              key={slice.key}
              testID={`slice-${slice.key}`}
              cx={100}
              cy={100}
              r={RADIUS}
              fill="none"
              stroke={String(colors[index])}
              strokeWidth={STROKE}
              strokeDasharray={`${Math.max((slice.weight / total) * CIRCUMFERENCE - gap, 1)} ${CIRCUMFERENCE}`}
              strokeDashoffset={-starts[index]}
              opacity={selectedKey && selectedKey !== slice.key ? 0.35 : 1}
              onPress={slice.onPress}
            />
          ))}
        </G>
      </Svg>
      <View pointerEvents="box-none" className="absolute inset-0 items-center justify-center px-8">
        {children}
      </View>
    </View>
  );
};
