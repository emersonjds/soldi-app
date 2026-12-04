import { type ColorTokens, View } from "tamagui";

const SHAPE = {
  block: { w: "100%", h: 72, rounded: 12 },
  line: { w: "100%", h: 12, rounded: 6 },
  circle: { w: 40, h: 40, rounded: "full" },
} as const;

/** Muted placeholder in the shape of the content it stands for; hidden from screen readers. */
// ponytail: static fill, no shimmer yet; add it with the per-screen recipes.
export const Skeleton = ({
  shape = "block",
  width,
  height,
}: {
  shape?: keyof typeof SHAPE;
  width?: number;
  height?: number;
}) => (
  <View
    testID="skeleton"
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    bg={"muted" as ColorTokens}
    w={width ?? SHAPE[shape].w}
    h={height ?? SHAPE[shape].h}
    rounded={SHAPE[shape].rounded}
  />
);
