import { TriangleAlert } from "lucide-react-native";
import { View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { useCSSVariable } from "uniwind";

import { cn } from "@/shared/lib/utils";

import { Icon } from "./icon";
import { Text } from "./text";

/** `values` are only coordinates (cents as Number); null is a point without data. */
export type ChartSeries = { label: string; values: (number | null)[] };

const WIDTH = 300;
const HEIGHT = 100;
const PAD = 8;

const LABEL_TONE = {
  idle: "text-muted-foreground",
  brand: "font-semibold text-brand",
  alert: "font-semibold text-tier-red",
} as const;

type MiniLineChartProps = {
  labels: string[];
  muted: ChartSeries;
  brand: ChartSeries;
  marked?: { index: number; alert: boolean };
};

const LegendDot = ({ label, className }: { label: string; className: string }) => (
  <View className="flex-row items-center gap-1.5">
    <View className={cn("size-2.5 rounded-full", className)} />
    <Text className="text-caption text-muted-foreground">{label}</Text>
  </View>
);

/** Two series over the same labels, scaled together; decorative for screen readers (the verdict speaks). */
export const MiniLineChart = ({ labels, muted, brand, marked }: MiniLineChartProps) => {
  const [mutedColor, brandColor, gridColor, alertColor] = useCSSVariable([
    "--color-muted-foreground",
    "--color-brand",
    "--color-border",
    "--color-tier-red",
  ]);
  const known = [...muted.values, ...brand.values].filter((value): value is number => Number.isFinite(value));
  const top = Math.max(...known);
  const span = top - Math.min(...known) || 1;
  const xOf = (index: number) => ((index + 0.5) * WIDTH) / labels.length;
  const yOf = (value: number) => PAD + ((top - value) / span) * (HEIGHT - 2 * PAD);
  const pathOf = (values: (number | null)[]) =>
    values
      .flatMap((value, index) => (value === null ? [] : [`${xOf(index).toFixed(1)} ${yOf(value).toFixed(1)}`]))
      .map((point, index) => `${index === 0 ? "M" : "L"}${point}`)
      .join(" ");
  const markedValue = marked ? brand.values[marked.index] : null;
  const markColor = String(marked?.alert ? alertColor : brandColor);
  const markTone = marked?.alert ? "alert" : "brand";

  return (
    <View className="gap-2">
      <View className="flex-row justify-end gap-4">
        <LegendDot label={muted.label} className="bg-muted-foreground" />
        <LegendDot label={brand.label} className="bg-brand" />
      </View>
      <Svg
        width="100%"
        height={110}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        accessibilityElementsHidden
      >
        {[PAD, HEIGHT / 2, HEIGHT - PAD].map((gridY) => (
          <Line key={gridY} x1={0} x2={WIDTH} y1={gridY} y2={gridY} stroke={String(gridColor)} strokeWidth={1} />
        ))}
        <Path
          testID="line-muted"
          d={pathOf(muted.values)}
          fill="none"
          stroke={String(mutedColor)}
          strokeWidth={2}
          strokeDasharray="5 4"
        />
        <Path testID="line-brand" d={pathOf(brand.values)} fill="none" stroke={String(brandColor)} strokeWidth={2.5} />
        {marked && markedValue != null ? (
          <Circle testID="chart-mark" cx={xOf(marked.index)} cy={yOf(markedValue)} r={4} fill={markColor} />
        ) : null}
      </Svg>
      <View className="flex-row">
        {labels.map((label, index) => {
          const tone = marked?.index === index ? markTone : "idle";
          return (
            <View key={label} className="flex-1 items-center">
              {tone === "alert" ? (
                <Icon as={TriangleAlert} testID="chart-alert-icon" size={12} className="text-tier-red" />
              ) : null}
              <Text className={cn("text-caption", LABEL_TONE[tone])}>{label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};
