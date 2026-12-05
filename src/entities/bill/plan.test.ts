import { firstMonth, installmentOf, lastMonthOf } from "./plan";

describe("installmentOf", () => {
  it("counts the parcela back from the last month", () => {
    expect(installmentOf("2026-12", "2027-01-01", 6)).toBe(5);
    expect(installmentOf("2027-01", "2027-01-01", 6)).toBe(6);
    expect(installmentOf("2026-08", "2027-01-01", 6)).toBe(1);
  });

  it("has no parcela before the first or after the last month", () => {
    expect(installmentOf("2027-02", "2027-01-01", 6)).toBeNull();
    expect(installmentOf("2026-07", "2027-01-01", 6)).toBeNull();
  });
});

describe("firstMonth", () => {
  it("is this month while the due date is ahead or today, else the next", () => {
    expect(firstMonth("2026-11-12", 12)).toBe("2026-11");
    expect(firstMonth("2026-11-12", 10)).toBe("2026-12");
  });
});

describe("lastMonthOf", () => {
  it("starts the next parcela this month while its due date is ahead", () => {
    expect(lastMonthOf("2026-11-12", 20, 6, 4)).toBe("2026-12-01");
    expect(lastMonthOf("2026-11-12", 12, 6, 4)).toBe("2026-12-01");
    expect(lastMonthOf("2026-11-12", 10, 6, 4)).toBe("2027-01-01");
  });

  it("clamps the due day to the month's last day", () => {
    expect(lastMonthOf("2027-02-28", 31, 2, 0)).toBe("2027-03-01");
  });
});
