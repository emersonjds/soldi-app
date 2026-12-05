import { animationsReactNative } from "@tamagui/config/animations-rn";
import { defaultConfig } from "@tamagui/config/v6";
import { createTamagui, createTokens } from "tamagui";

import palette from "./src/shared/config/palette.json";

type CamelCase<Name extends string> = Name extends `${infer Head}-${infer Tail}`
  ? `${Head}${CamelCase<Capitalize<Tail>>}`
  : Name;

type Palette = typeof palette;

const camelCase = (kebabName: string) => kebabName.replace(/-(\w)/g, (_match, letter: string) => letter.toUpperCase());

const color = Object.fromEntries(Object.entries(palette).map(([name, value]) => [camelCase(name), value])) as {
  [Name in keyof Palette as CamelCase<Name>]: string;
};

// A `background` color token would shadow the theme's `$background`, so sub-themes like `brand` never paint it.
const { background: _themeOwnedBackground, ...colorTokens } = color;

const tokens = createTokens({
  ...defaultConfig.tokens,
  color: { ...defaultConfig.tokens.color, ...colorTokens },
});

const lightBrand = {
  ...defaultConfig.themes.light,
  background: color.brand,
  "background-hover": color.brandHover,
  "background-press": color.brandHover,
  "background-focus": color.brandHover,
  "border-color": color.brand,
  "border-color-hover": color.brandHover,
  "border-color-press": color.brandHover,
  color: color.brandForeground,
  "color-hover": color.brandForeground,
  "color-press": color.brandForeground,
};

const themes = {
  ...defaultConfig.themes,
  light: {
    ...defaultConfig.themes.light,
    background: color.background,
    color: color.foreground,
    "border-color": color.border,
    "placeholder-color": color.mutedForeground,
  },
  light_brand: lightBrand,
  // Tamagui's Button wraps its frame in a `level2` sub-theme.
  light_brand_level2: lightBrand,
};

export const config = createTamagui({ ...defaultConfig, animations: animationsReactNative, tokens, themes });

export type AppConfig = typeof config;

declare module "tamagui" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Tamagui's documented augmentation shape
  interface TamaguiCustomConfig extends AppConfig {}
}

export default config;
