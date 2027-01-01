/// <reference types="node" />
import { readFileSync } from "node:fs";

import { BANKS } from "@/entities/bill/bank";

const css = readFileSync("src/global.css", "utf8");

const colorsOf = (block: string) => {
  const [, body = ""] = css.split(`${block} {`);
  const declarations = body.split("}")[0].matchAll(/--color-([\w-]+): (#[0-9a-f]{6});/g);
  return new Map([...declarations].map(([, name, value]): [string, string] => [name, value]));
};

const shared = colorsOf("@theme");
const light = colorsOf("@variant light");
const dark = colorsOf("@variant dark");
const THEMES = [
  { theme: "light", tokens: new Map([...shared, ...light]) },
  { theme: "dark", tokens: new Map([...shared, ...dark]) },
];

const luminance = (hex: string) => {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrast = (one: string, other: string) => {
  const [darker, lighter] = [luminance(one), luminance(other)].sort((first, second) => first - second);
  return (lighter + 0.05) / (darker + 0.05);
};

const contrastIn = (tokens: Map<string, string>, one: string, other: string) =>
  contrast(tokens.get(one) ?? "", tokens.get(other) ?? "");

const numbered = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${prefix}-${index + 1}`);

const CATEGORIES = numbered("cat", 24);
const BANK_COLORS = BANKS.flatMap(({ key }) => [`bank-${key}`, `bank-${key}-foreground`]);
const UNCHANGED_IN_DARK = [...numbered("logo", 5), ...CATEGORIES, ...BANK_COLORS];
const SURFACES = ["background", "card", "popover", "secondary", "accent"];
const TIERS = ["tier-red", "tier-light-red", "tier-yellow", "tier-light-green", "tier-green"];

describe("theme blocks", () => {
  it("declares the same colors in light and dark", () => {
    expect(light.size).toBeGreaterThan(0);
    expect([...dark.keys()].sort()).toEqual([...light.keys()].sort());
  });

  it("keeps only the logo, category and bank colors out of the two themes", () => {
    expect([...shared.keys()].sort()).toEqual([...UNCHANGED_IN_DARK].sort());
  });
});

describe.each(THEMES)("contrast, $theme", ({ tokens }) => {
  it.each([
    ...SURFACES.flatMap((surface) => [
      ["foreground", surface],
      ["muted-foreground", surface],
      ["destructive", surface],
      ["brand-strong", surface],
    ]),
    ["card-foreground", "card"],
    ["popover-foreground", "popover"],
    ["secondary-foreground", "secondary"],
    ["accent-foreground", "accent"],
    ["foreground", "brand-soft"],
    ["muted-foreground", "brand-soft"],
    ["brand-strong", "brand-soft"],
    ["brand-hover", "brand-soft"],
    ["brand-strong", "brand-highlight"],
    ["brand-highlight-foreground", "brand-highlight"],
    ["primary", "card"],
    ["primary-foreground", "primary"],
    ["primary-foreground", "destructive"],
    ["brand-foreground", "brand"],
    ["brand-foreground", "brand-hover"],
    ["income-text", "card"],
    ["income-text", "income-soft"],
    ["expense-text", "card"],
    ["expense-text", "expense-soft"],
    ["wordmark", "card"],
    ...TIERS.flatMap((tier) => [
      [`${tier}-foreground`, `${tier}-soft`],
      [`${tier}-foreground`, "card"],
    ]),
  ])("%s on %s reaches 4.5:1", (text, surface) => {
    expect(contrastIn(tokens, text, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["primary", "ring", "income", "expense", "split-daily", ...CATEGORIES])(
    "%s reaches 3:1 on the card",
    (graphic) => {
      expect(contrastIn(tokens, graphic, "card")).toBeGreaterThanOrEqual(3);
    },
  );
});

it.each(TIERS)("%s reaches 3:1 on the dark card", (tier) => {
  expect(contrastIn(dark, tier, "card")).toBeGreaterThanOrEqual(3);
});

/** `color` painted over `surface` at `opacity`. */
const over = (color: string, surface: string, opacity: number) =>
  `#${[1, 3, 5]
    .map((start) => {
      const [top, bottom] = [color, surface].map((hex) => Number.parseInt(hex.slice(start, start + 2), 16));
      return Math.round(top * opacity + bottom * (1 - opacity))
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;

it.each(BANKS)("$key reads at 4.5:1 on both ends of its face", ({ key, face, ink, disc, discInk, depth }) => {
  const [background, text] = [shared.get(`bank-${key}`) ?? "", shared.get(`bank-${key}-foreground`) ?? ""];
  const [, tint, percent] = depth.match(/ to-(black|white)\/(\d+)$/) ?? [];
  const end = over(tint === "black" ? "#000000" : "#ffffff", background, Number(percent) / 100);

  expect([face, discInk]).toEqual([`bg-bank-${key}`, `text-bank-${key}`]);
  expect([disc, ink]).toEqual([`bg-bank-${key}-foreground`, `text-bank-${key}-foreground`]);
  expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(text, end)).toBeGreaterThanOrEqual(4.5);
});
