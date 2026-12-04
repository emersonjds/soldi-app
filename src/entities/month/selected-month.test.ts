const loadStore = () => jest.requireActual<typeof import("./selected-month")>("./selected-month").useSelectedMonth;

describe("selected month store", () => {
  beforeEach(() => {
    jest.resetModules();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("defaults to the São Paulo month even when UTC already turned the month", () => {
    jest.useFakeTimers({ now: new Date("2026-11-30T23:30:00-03:00") });

    expect(loadStore().getState().month).toBe("2026-11");
  });

  it("updates the month with setMonth", () => {
    const useSelectedMonth = loadStore();

    useSelectedMonth.getState().setMonth("2027-01");

    expect(useSelectedMonth.getState().month).toBe("2027-01");
  });
});
