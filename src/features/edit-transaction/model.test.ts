import type { Schemas } from "@/shared/api/client";

import { scopeLocked } from "./model";

const entry = (every: Schemas["RepeatEvery"], date: string): Schemas["Transaction"] => ({
  id: "tx-1",
  amount: "39.90",
  category: {
    id: "id-Lazer",
    name: "Lazer",
    kind: "daily",
    color: "cat-3",
    icon: "film",
    is_card_group: false,
    is_savings: false,
  },
  date,
  kind: "daily",
  series: { id: "series-1", position: 2, total: 12, last_date: "2027-10-09", every, open_ended: false },
});

describe("scopeLocked", () => {
  it.each([
    ["month", "2026-12-09", "2026-12-31", false],
    ["month", "2026-12-09", "2027-01-01", true],
    ["year", "2026-12-09", "2026-12-01", false],
    ["year", "2026-12-09", "2026-11-30", true],
    ["week", "2026-12-09", "2026-12-13", false],
    ["week", "2026-12-09", "2026-12-07", false],
    ["week", "2026-12-07", "2026-12-06", true],
    ["week", "2026-12-13", "2026-12-14", true],
    ["day", "2026-12-09", "2026-12-10", true],
    ["day", "2026-12-09", "2026-12-09", false],
  ] as const)("a %s series moved from %s to %s locks the scope: %s", (every, from, to, locked) => {
    expect(scopeLocked(entry(every, from), to)).toBe(locked);
  });

  it("never locks a single entry", () => {
    expect(scopeLocked({ ...entry("month", "2026-12-09"), series: null }, "2027-03-01")).toBe(false);
  });
});
