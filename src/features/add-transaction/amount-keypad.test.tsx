import { render, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";

import { createWrapper } from "@/shared/testing/providers";

import { AmountKeypad } from "./amount-keypad";

const KeypadHarness = () => {
  const [amountCents, setAmountCents] = useState(0);
  return <AmountKeypad amountCents={amountCents} onChange={setAmountCents} />;
};

const type = async (...keys: string[]) => {
  const user = userEvent.setup();
  for (const key of keys) await user.press(screen.getByText(key));
};

describe("AmountKeypad", () => {
  it("starts at zero", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    expect(screen.getByText(/R\$\s0,00/)).toBeOnTheScreen();
  });

  it("fills the amount from the right in cents", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    await type("1", "8", "4", "3", "1");
    expect(screen.getByText(/R\$\s184,31/)).toBeOnTheScreen();
  });

  it("appends two zeros with the 00 key and removes the last digit with Apagar", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    await type("7", "00");
    expect(screen.getByText(/R\$\s7,00/)).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByLabelText("Apagar"));
    expect(screen.getByText(/R\$\s0,70/)).toBeOnTheScreen();
  });

  it("ignores leading zeros and stops at ten digits", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    await type("0", "00", "9", "9", "9", "9", "9", "9", "9", "9", "9", "9", "9");
    expect(screen.getByText(/R\$\s99\.999\.999,99/)).toBeOnTheScreen();
  });
});
