import { render, screen } from "@testing-library/react-native";

import { BankMark } from "./bank-mark";

const hidden = { includeHiddenElements: true };

describe("BankMark", () => {
  it.each(["row", "chip"] as const)(
    "draws the initial in the bank's color, hidden from screen readers, %s",
    async (size) => {
      await render(<BankMark name="Porto Seguro" size={size} />);

      expect(screen.queryByText("P")).not.toBeOnTheScreen();
      expect(screen.getByText("P", hidden)).toHaveProp(
        "className",
        expect.stringContaining("text-bank-porto-foreground"),
      );
      expect(screen.getByTestId("bank-mark-card", hidden)).toHaveProp(
        "className",
        expect.stringContaining("bg-bank-porto"),
      );
    },
  );

  it("draws the card icon for an unknown bank", async () => {
    await render(<BankMark name="Padaria" />);

    expect(screen.getByTestId("bank-mark-icon", hidden)).toBeOnTheScreen();
    expect(screen.getByTestId("bank-mark-card", hidden)).toHaveProp(
      "className",
      expect.stringContaining("bg-bank-neutral"),
    );
  });
});
