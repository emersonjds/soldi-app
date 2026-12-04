import { fireEvent, render, screen } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

import { createWrapper } from "@/shared/testing/providers";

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
