import { render, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";

import { createWrapper } from "@/shared/testing/providers";

import { AmountDisplay, AmountKeypad } from "./amount-keypad";

const KeypadHarness = () => {
  const [amountCents, setAmountCents] = useState(0);
  return (
    <>
      <AmountDisplay amountCents={amountCents} />
      <AmountKeypad amountCents={amountCents} onChange={setAmountCents} />
    </>
  );
};

const type = async (...keys: string[]) => {
  const user = userEvent.setup();
  for (const key of keys) await user.press(screen.getByText(key));
};

describe("AmountKeypad", () => {
  it("starts at zero", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    expect(screen.getByLabelText(/R\$\s0,00/)).toBeOnTheScreen();
  });

  it("fills the amount from the right in cents", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    await type("1", "8", "4", "3", "1");
    expect(screen.getByLabelText(/R\$\s184,31/)).toBeOnTheScreen();
  });

  it("appends two zeros with the 00 key and removes the last digit with Apagar", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    await type("7", "00");
    expect(screen.getByLabelText(/R\$\s7,00/)).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByLabelText("Apagar"));
    expect(screen.getByLabelText(/R\$\s0,70/)).toBeOnTheScreen();
  });

  it("ignores leading zeros and stops at ten digits", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    await type("0", "00", "9", "9", "9", "9", "9", "9", "9", "9", "9", "9", "9");
    expect(screen.getByLabelText(/R\$\s99\.999\.999,99/)).toBeOnTheScreen();
  });

  it("fills the last free digit when 00 is pressed at nine digits", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    await type("1", "2", "3", "4", "5", "6", "7", "8", "9", "00");
    expect(screen.getByLabelText(/R\$\s12\.345\.678,90/)).toBeOnTheScreen();
  });

  it("shows the amount once to screen readers, the pieces hidden", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    await type("1", "8", "4", "3", "1");
    expect(screen.getByLabelText(/R\$\s184,31/)).toBeOnTheScreen();
    expect(screen.queryByText("184")).not.toBeOnTheScreen();
    expect(screen.getByText("184", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("keeps the reais on one line, shrinking to fit", async () => {
    await render(<KeypadHarness />, { wrapper: createWrapper() });
    await type("1", "2", "3", "4", "5", "6", "7", "8", "9", "00");
    const reais = screen.getByText("12.345.678", { includeHiddenElements: true });
    expect(reais).toHaveProp("numberOfLines", 1);
    expect(reais).toHaveProp("adjustsFontSizeToFit", true);
  });
});
