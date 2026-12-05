import { addMonths, dayMonth, monthLong } from "./date";

describe("monthLong", () => {
  it("names the month in Portuguese with its year", () => {
    expect(monthLong("2026-11")).toBe("novembro de 2026");
  });

  it("names January and December at the edges of the year", () => {
    expect(monthLong("2027-01")).toBe("janeiro de 2027");
    expect(monthLong("2026-12")).toBe("dezembro de 2026");
  });
});

describe("dayMonth", () => {
  it("shows a date as day/month", () => {
    expect(dayMonth("2026-11-02")).toBe("02/11");
  });
});

describe("addMonths", () => {
  it("goes back across a year boundary several months at a time", () => {
    expect(addMonths("2026-02", -14)).toBe("2024-12");
  });
});
