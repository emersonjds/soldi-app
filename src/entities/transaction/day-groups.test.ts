import { groupByDay, recentDays } from "./day-groups";
import { transactionsMockFixture } from "./fixtures";

const datesOf = (groups: { date: string }[]) => groups.map((group) => group.date);

describe("groupByDay", () => {
  it("groups the month by date, newest day first, keeping each day's rows", () => {
    const groups = groupByDay(transactionsMockFixture);

    expect(datesOf(groups)).toEqual(["2026-11-20", "2026-11-10", "2026-11-09", "2026-11-07", "2026-11-05"]);
    expect(groups[1].transactions.map((transaction) => transaction.id)).toEqual(["tx-12", "tx-11", "tx-10", "tx-09"]);
  });

  it("sorts days newest first whatever order the rows come in", () => {
    const groups = groupByDay([...transactionsMockFixture].reverse());

    expect(datesOf(groups)).toEqual(["2026-11-20", "2026-11-10", "2026-11-09", "2026-11-07", "2026-11-05"]);
  });

  it("has no group for no rows", () => {
    expect(groupByDay([])).toEqual([]);
  });
});

describe("recentDays", () => {
  const groups = groupByDay(transactionsMockFixture);

  it("shows the 3 newest days up to today on the current month, future rows left out", () => {
    expect(datesOf(recentDays(groups, "2026-11-10"))).toEqual(["2026-11-10", "2026-11-09", "2026-11-07"]);
  });

  it("shows the last 3 days of a past month", () => {
    expect(datesOf(recentDays(groups, "2026-12-01"))).toEqual(["2026-11-20", "2026-11-10", "2026-11-09"]);
  });

  it("shows the first 3 days of a future month", () => {
    expect(datesOf(recentDays(groups, "2026-10-15"))).toEqual(["2026-11-09", "2026-11-07", "2026-11-05"]);
  });

  it("shows nothing for an empty month", () => {
    expect(recentDays([], "2026-11-10")).toEqual([]);
  });
});
