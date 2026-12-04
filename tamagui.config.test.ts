/// <reference types="node" />
import { readFileSync } from "node:fs";

import palette from "./src/shared/config/palette.json";
import { config } from "./tamagui.config";

describe("tamagui config", () => {
  it("takes every palette color as a camelCase color token", () => {
    expect(config.tokens.color.tierLightRedSoft.val).toBe(palette["tier-light-red-soft"]);
    expect(config.tokens.color.brandForeground.val).toBe(palette["brand-foreground"]);
    expect(config.tokens.color.cat24.val).toBe(palette["cat-24"]);
  });

  it("holds no color literal of its own", () => {
    expect(readFileSync(`${__dirname}/tamagui.config.ts`, "utf8")).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
