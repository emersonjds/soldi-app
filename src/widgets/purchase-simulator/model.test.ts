import { forecastFixture, WEB_BOUNDS } from "@/entities/forecast/fixtures";

import { draftRows, parcelasHelper, simulate } from "./model";

/** R$ 3.000,00 all year, fevereiro dipping to R$ 1.120,00 from the 15th to the 24th. */
const DIP = forecastFixture("2026-12-05", "2026-12-05", "2027-11-30", [
  ["2026-12-05", "3000.00"],
  ["2027-02-15", "1120.00"],
  ["2027-02-25", "3000.00"],
]);

describe("draftRows", () => {
  it("is one negative row for a purchase à vista", () => {
    expect(draftRows({ amountCents: 670_000, date: "2026-11-10", count: 1 })).toEqual([
      { date: "2026-11-10", cents: -670_000 },
    ]);
  });

  it("splits the amount on each parcela, one a month, the last taking the remainder", () => {
    const parcelas = draftRows({ amountCents: 100_001, date: "2026-11-10", count: 10 });
    expect(parcelas.map((row) => row.cents)).toEqual([...Array(9).fill(-10_000), -10_001]);
    expect(parcelas[9].date).toBe("2027-08-10");
  });

  it("lands a parcela dated on the 31st on a shorter month's last day", () => {
    const parcelas = draftRows({ amountCents: 300, date: "2027-01-31", count: 3 });
    expect(parcelas.map((row) => row.date)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
  });
});

describe("parcelasHelper", () => {
  it("names the count and the parcela, and the last one only when the remainder changes it", () => {
    expect(parcelasHelper(100_000, 10)).toMatch(/^10× R\$\s100,00$/);
    expect(parcelasHelper(100_001, 10)).toMatch(/^10× R\$\s100,00 \(última R\$\s100,01\)$/);
  });
});

describe("simulate", () => {
  it("fits R$ 1.000,00 em 10×: the tightest month after it is fevereiro at R$ 820,00 Apertado", () => {
    const result = simulate(DIP, draftRows({ amountCents: 100_000, date: "2026-12-05", count: 10 }), WEB_BOUNDS);

    expect(result.firstRed).toBeUndefined();
    expect(result.tightest).toEqual({ month: "2027-02", lowest: "yellow", low: "820.00", redDays: 0 });
    expect(result.before.map((month) => month.month)).toHaveLength(12);
    expect(result.before[2].low).toBe("1120.00");
    expect(result.after.map((month) => month.low)).toEqual([
      "2900.00",
      "2800.00",
      "820.00",
      "2600.00",
      "2500.00",
      "2400.00",
      "2300.00",
      "2200.00",
      "2100.00",
      "2000.00",
      "2000.00",
      "2000.00",
    ]);
  });

  it("names the first month a purchase à vista takes below zero and its lowest balance", () => {
    const result = simulate(DIP, draftRows({ amountCents: 400_000, date: "2026-12-05", count: 1 }), WEB_BOUNDS);

    expect(result.firstRed).toMatchObject({ month: "2026-12", low: "-1000.00", lowest: "red" });
  });

  it("does not call a month already below zero without the purchase a new red month", () => {
    const alreadyRed = forecastFixture("2026-12-05", "2026-12-05", "2027-11-30", [
      ["2026-12-05", "3000.00"],
      ["2027-02-15", "-100.00"],
      ["2027-02-25", "3000.00"],
    ]);
    const result = simulate(alreadyRed, draftRows({ amountCents: 5_000, date: "2026-12-05", count: 1 }), WEB_BOUNDS);

    expect(result.firstRed).toBeUndefined();
    expect(result.tightest).toMatchObject({ month: "2027-02", low: "-150.00", lowest: "light_red" });
  });

  it("is the baseline for an amount of zero", () => {
    const result = simulate(DIP, draftRows({ amountCents: 0, date: "2026-12-05", count: 1 }), WEB_BOUNDS);

    expect(result.after).toEqual(result.before);
    expect(result.tightest).toMatchObject({ month: "2027-02", low: "1120.00" });
  });

  it("has no tightest month when the forecast has no day", () => {
    const result = simulate({ today: "2026-12-05", days: [] }, [], WEB_BOUNDS);

    expect(result.tightest).toBeNull();
    expect(result.firstRed).toBeUndefined();
  });
});
