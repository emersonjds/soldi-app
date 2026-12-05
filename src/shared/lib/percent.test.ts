import { formatPct, formatSentPct, wholeShare } from "./percent";

describe("formatSentPct", () => {
  it("keeps the API's digits with a comma and drops a zero decimal", () => {
    expect(["53.1", "18.0", "100.0", "0.8", "45"].map(formatSentPct)).toEqual(["53,1", "18", "100", "0,8", "45"]);
  });
});

describe("formatPct", () => {
  it("writes the API's percentage as a whole pt-BR percent", () => {
    expect([formatPct("26.0"), formatPct("86.7"), formatPct("8.4"), formatPct("100")]).toEqual([
      "26%",
      "87%",
      "8%",
      "100%",
    ]);
  });
});

describe("wholeShare", () => {
  it("rounds the share of a base in cents to whole percent, half to even", () => {
    expect([wholeShare(1, 3), wholeShare(2, 3), wholeShare(1, 8), wholeShare(3, 8), wholeShare(0, 500)]).toEqual([
      33, 67, 12, 38, 0,
    ]);
  });

  it("gives the whole base as 100", () => {
    expect(wholeShare(636_160, 636_160)).toBe(100);
  });
});
