import {
  addMonths,
  dayLabel,
  dayMonthSeen,
  monthName,
  monthShort,
  nearDay,
  nearMonth,
  previousDay,
  repeatDates,
  slashDate,
  todayISO,
} from "./date";

describe("monthName", () => {
  it("names the month alone in Portuguese", () => {
    expect([monthName("2026-11"), monthName("2027-01"), monthName("2026-03")]).toEqual([
      "novembro",
      "janeiro",
      "março",
    ]);
  });
});

describe("monthShort", () => {
  it("abbreviates the month with its year", () => {
    expect([monthShort("2026-11"), monthShort("2027-03")]).toEqual(["nov 2026", "mar 2027"]);
  });
});

describe("nearMonth", () => {
  it("adds the year only from twelve months away", () => {
    expect([nearMonth("2027-01", "2026-12"), nearMonth("2027-11", "2026-12")]).toEqual(["janeiro", "novembro"]);
    expect([nearMonth("2027-12", "2026-12"), nearMonth("2025-12", "2026-12")]).toEqual([
      "dezembro de 2027",
      "dezembro de 2025",
    ]);
  });
});

describe("nearDay", () => {
  it("adds the year only from twelve months away", () => {
    expect([nearDay("2027-01-04", "2026-12"), nearDay("2027-11-30", "2026-12")]).toEqual(["04/01", "30/11"]);
    expect([nearDay("2027-12-04", "2026-12"), nearDay("2025-12-04", "2026-12")]).toEqual(["04/12/2027", "04/12/2025"]);
  });
});

describe("dayMonthSeen", () => {
  it("adds the year only when it is not the viewed one", () => {
    expect(dayMonthSeen("2027-01-04", "2027-01")).toBe("04/01");
    expect(dayMonthSeen("2027-01-04", "2026-12")).toBe("04/01/2027");
  });
});

describe("slashDate", () => {
  it("writes the full date", () => expect(slashDate("2026-12-01")).toBe("01/12/2026"));
});

describe("dayLabel", () => {
  it("says Hoje and Ontem for the last two days", () => {
    expect(dayLabel("2026-11-10", "2026-11-10")).toBe("Hoje, 10 nov");
    expect(dayLabel("2026-11-09", "2026-11-10")).toBe("Ontem, 9 nov");
  });

  it("says the short weekday for any other day", () => {
    expect([dayLabel("2026-11-06", "2026-11-10"), dayLabel("2026-11-07", "2026-11-10")]).toEqual([
      "sex, 6 nov",
      "sáb, 7 nov",
    ]);
    expect(dayLabel("2026-11-12", "2026-11-10")).toBe("qui, 12 nov");
  });

  it("says Ontem across a month boundary", () => {
    expect(dayLabel("2026-10-31", "2026-11-01")).toBe("Ontem, 31 out");
  });
});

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

describe("repeatDates", () => {
  it("gives the next count - 1 monthly dates, a day past the month's end landing on its last day", () => {
    expect(repeatDates("2026-11-10", 3)).toEqual(["2026-12-10", "2027-01-10"]);
    expect(repeatDates("2026-01-31", 4)).toEqual(["2026-02-28", "2026-03-31", "2026-04-30"]);
    expect(repeatDates("2027-12-31", 3)).toEqual(["2028-01-31", "2028-02-29"]);
    expect(repeatDates("2026-11-10", 1)).toEqual([]);
  });
});
