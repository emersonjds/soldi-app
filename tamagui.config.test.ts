/// <reference types="node" />
import { readFileSync } from "node:fs";

import tailwindConfig from "./tailwind.config";
import { config } from "./tamagui.config";

describe("tamagui config", () => {
  it("takes every tailwind color as a camelCase color token", () => {
    expect(config.tokens.color.tierLightRedSoft.val).toBe("#fcede3");
    expect(config.tokens.color.brandForeground.val).toBe("#ffffff");
    expect(config.tokens.color.cat24.val).toBe(tailwindConfig.theme.extend.colors["cat-24"]);
  });

  it("holds no color literal of its own", () => {
    expect(readFileSync(`${__dirname}/tamagui.config.ts`, "utf8")).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
