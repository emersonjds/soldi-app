import { addMonths } from "./date";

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
