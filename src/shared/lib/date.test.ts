import { addMonths, previousDay, todayISO } from "./date";

describe("todayISO", () => {
  afterEach(() => jest.useRealTimers());

  it("returns the São Paulo calendar day when UTC is already on the next day", () => {
    jest.useFakeTimers({ now: new Date("2026-12-02T01:30:00Z") });
    expect(todayISO()).toBe("2026-12-01");
  });
});

describe("addMonths", () => {
  it("adds months within the same year", () => {
    expect(addMonths("2026-11", 1)).toBe("2026-12");
  });

  it("rolls over into the next year", () => {
    expect(addMonths("2026-11", 2)).toBe("2027-01");
  });

  it("subtracts months with a negative count", () => {
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });

  it("returns the same month for a zero count", () => {
    expect(addMonths("2026-06", 0)).toBe("2026-06");
  });
});

describe("previousDay", () => {
  it("steps back across a month and a year", () => {
    expect([previousDay("2026-12-01"), previousDay("2026-03-01"), previousDay("2026-01-01")]).toEqual([
      "2026-11-30",
      "2026-02-28",
      "2025-12-31",
    ]);
  });
});
