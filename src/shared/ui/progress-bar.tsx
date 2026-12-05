import { Progress } from "tamagui";

/** A 6 pt bar for an API percentage (`"32.0"`); the number is display only, capped at full. */
export const ProgressBar = ({ value, tone = "brand" }: { value: string; tone?: "brand" | "income" }) => (
  <Progress accessible value={Math.min(Number(value), 100)} max={100} size="sm" bg="muted" rounded="full">
    <Progress.Indicator testID="progress-indicator" bg={tone} rounded="full" />
  </Progress>
);
