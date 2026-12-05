import { cents, fromCents, nextTierDown, TIER_LABEL, TIER_ORDER, tierOf } from "./tier";

describe("nextTierDown", () => {
  const bounds = { tier_red: "-500.00", tier_zero: "0.00", tier_yellow: "1000.00", tier_green: "2000.00" };

  it("names the bound and tier a balance falls into one step down", () => {
    expect(nextTierDown("green", bounds)).toEqual({ below: "2000.00", tier: "light_green" });
    expect(nextTierDown("light_green", bounds)).toEqual({ below: "1000.00", tier: "yellow" });
    expect(nextTierDown("yellow", bounds)).toEqual({ below: "0.00", tier: "light_red" });
    expect(nextTierDown("light_red", bounds)).toEqual({ below: "-500.00", tier: "red" });
  });

  it("has nothing below red", () => {
    expect(nextTierDown("red", bounds)).toBeNull();
  });
});

describe("tier", () => {
  it("names the five tiers from worst to best as the sheet does", () => {
    expect(TIER_ORDER.map((tier) => TIER_LABEL[tier])).toEqual([
      "Crítico",
      "Atenção",
      "Apertado",
      "Confortável",
      "Folga",
    ]);
  });

  it("places a balance with the server's lower bounds", () => {
    const bounds = { tier_red: "-500.00", tier_zero: "0", tier_yellow: "1000.5", tier_green: "2000.00" };
    expect(tierOf("-500.01", bounds)).toBe("red");
    expect(tierOf("-500", bounds)).toBe("light_red");
    expect(tierOf("-0.01", bounds)).toBe("light_red");
    expect(tierOf("0.00", bounds)).toBe("yellow");
    expect(tierOf("1000.49", bounds)).toBe("yellow");
    expect(tierOf("1000.50", bounds)).toBe("light_green");
    expect(tierOf("2000", bounds)).toBe("green");
  });

  it("reads an API decimal as whole cents", () => {
    expect([cents("184.31"), cents("-675.5"), cents("12"), cents("0.05")]).toEqual([18_431, -67_550, 1_200, 5]);
  });

  it("turns cents back into an API decimal", () => {
    expect([fromCents(-67_500), fromCents(5), fromCents(-5), fromCents(0), fromCents(615_000)]).toEqual([
      "-675.00",
      "0.05",
      "-0.05",
      "0.00",
      "6150.00",
    ]);
  });
});
