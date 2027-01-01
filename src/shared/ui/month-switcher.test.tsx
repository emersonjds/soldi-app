import { fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

import { createWrapper } from "@/shared/testing/providers";
import { measureSelectTrigger, SelectHost } from "@/shared/testing/select";

import { MonthSwitcher } from "./month-switcher";

jest.mock("expo-haptics", () => ({ selectionAsync: jest.fn(() => Promise.reject(new Error("haptics unavailable"))) }));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-12-04" }));

describe("MonthSwitcher", () => {
  it("steps back and forward across the year with a selection haptic", async () => {
    const onChange = jest.fn();
    await render(<MonthSwitcher month="2026-01" onChange={onChange} />, { wrapper: createWrapper() });
    expect(screen.getByText("janeiro de 2026")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Mês anterior" }));
    expect(onChange).toHaveBeenLastCalledWith("2025-12");
    await fireEvent.press(screen.getByRole("button", { name: "Próximo mês" }));
    expect(onChange).toHaveBeenLastCalledWith("2026-02");
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
  });

  it("jumps back to the current São Paulo month when the label is tapped", async () => {
    const onChange = jest.fn();
    await render(<MonthSwitcher month="2026-03" onChange={onChange} />, { wrapper: createWrapper() });
    const label = screen.getByRole("button", { name: "março de 2026" });
    expect(label).toHaveProp("accessibilityHint", "Voltar para o mês atual");
    await fireEvent.press(label);
    expect(onChange).toHaveBeenCalledWith("2026-12");
  });

  it("does nothing when the label is tapped on the current month", async () => {
    const onChange = jest.fn();
    await render(<MonthSwitcher month="2026-12" onChange={onChange} />, { wrapper: createWrapper() });
    await fireEvent.press(screen.getByRole("button", { name: "dezembro de 2026" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });
});

describe("MonthSwitcher with the opening date", () => {
  const onChange = jest.fn();
  const renderSwitcher = async (month: string, openingDate: string | undefined) => {
    await render(
      <SelectHost>
        <MonthSwitcher month={month} onChange={onChange} openingDate={openingDate} />
      </SelectHost>,
      { wrapper: createWrapper() },
    );
    return userEvent.setup();
  };
  const openYears = async (month: string, openingDate: string) => {
    const user = await renderSwitcher(month, openingDate);
    await user.press(screen.getByRole("combobox"));
    return user;
  };

  beforeEach(() => {
    onChange.mockClear();
    measureSelectTrigger();
  });
  afterEach(() => jest.restoreAllMocks());

  it("shows the month name beside a year trigger that assistive tech reads in full", async () => {
    await renderSwitcher("2026-02", "2025-03-10");
    expect(screen.getByText("fevereiro")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "fevereiro de 2026" })).toBeOnTheScreen();
    const trigger = screen.getByRole("combobox", { name: "Ano, 2026" });
    expect(trigger).toHaveProp("accessibilityHint", "Escolher o ano");
    expect(trigger).toHaveProp("hitSlop", { top: 8, bottom: 8 });
  });

  it("lists the years from eleven months ahead down to the opening one, the shown year selected", async () => {
    await openYears("2026-02", "2025-03-10");
    const [next, shown, opening, ...others] = screen.getAllByRole("option");
    expect(next).toHaveTextContent("2027");
    expect(shown).toHaveTextContent("2026");
    expect(opening).toHaveTextContent("2025");
    expect(others).toEqual([]);
    expect(shown).toBeSelected();
    expect(next).not.toBeSelected();
  });

  it.each([
    { picked: "2026", opens: "2026-12", rule: "the current month for the current year" },
    { picked: "2027", opens: "2027-01", rule: "January for another year" },
    { picked: "2025", opens: "2025-03", rule: "the opening month when January is before it" },
  ])("opens $rule and closes the list", async ({ picked, opens }) => {
    const user = await openYears("2026-02", "2025-03-10");
    await user.press(screen.getByRole("option", { name: picked }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(opens);
    expect(screen.queryByRole("option")).not.toBeOnTheScreen();
  });

  it("keeps the month name as the way back to the current month", async () => {
    const user = await renderSwitcher("2025-06", "2025-03-10");
    await user.press(screen.getByRole("button", { name: "junho de 2025" }));
    expect(onChange).toHaveBeenCalledWith("2026-12");
  });

  it("still shows the year of a month the arrows took past the list", async () => {
    await openYears("2029-05", "2025-03-10");
    expect(screen.getByRole("combobox", { name: "Ano, 2029" })).toHaveTextContent("2029");
    expect(screen.queryByRole("option", { name: "2029" })).not.toBeOnTheScreen();
  });

  it.each([
    { reason: "the range has one year", openingDate: "2027-01-01" },
    { reason: "the opening date is unknown", openingDate: undefined },
  ])("shows month and year as plain text when $reason", async ({ openingDate }) => {
    await renderSwitcher("2027-01", openingDate);
    expect(screen.getByText("janeiro de 2027")).toBeOnTheScreen();
    expect(screen.queryByRole("combobox")).not.toBeOnTheScreen();
  });
});
