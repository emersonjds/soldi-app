import { defaultConfig } from "@tamagui/config/v6";
import { createTamagui, createTokens } from "tamagui";

import tailwindConfig from "./tailwind.config";

type CamelCase<Name extends string> = Name extends `${infer Head}-${infer Tail}`
  ? `${Head}${CamelCase<Capitalize<Tail>>}`
  : Name;

type TailwindColors = typeof tailwindConfig.theme.extend.colors;

const camelCase = (kebabName: string) => kebabName.replace(/-(\w)/g, (_match, letter: string) => letter.toUpperCase());

const color = Object.fromEntries(
  Object.entries(tailwindConfig.theme.extend.colors).map(([name, value]) => [camelCase(name), value]),
) as { [Name in keyof TailwindColors as CamelCase<Name>]: string };

const tokens = createTokens({
  ...defaultConfig.tokens,
  color: { ...defaultConfig.tokens.color, ...color },
});

const themes = {
  ...defaultConfig.themes,
  light: {
    ...defaultConfig.themes.light,
    background: color.background,
    color: color.foreground,
    borderColor: color.border,
    placeholderColor: color.mutedForeground,
  },
  light_brand: {
    ...defaultConfig.themes.light,
    background: color.brand,
    backgroundHover: color.brandHover,
    backgroundPress: color.brandHover,
    backgroundFocus: color.brandHover,
    borderColor: color.brand,
    color: color.brandForeground,
  },
};

export const config = createTamagui({ ...defaultConfig, tokens, themes });

export type AppConfig = typeof config;

declare module "tamagui" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Tamagui's documented augmentation shape
  interface TamaguiCustomConfig extends AppConfig {}
}

export default config;
