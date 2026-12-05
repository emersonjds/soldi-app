import { render, screen, userEvent } from "@testing-library/react-native";
import { Text } from "tamagui";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { Card } from "./card";

describe("Card", () => {
  it("draws a bordered card around its content", async () => {
    await render(
      <Card testID="card">
        <Text>Saldo</Text>
      </Card>,
      { wrapper: createWrapper() },
    );
    expect(screen.getByText("Saldo")).toBeOnTheScreen();
    expect(screen.getByTestId("card")).toHaveStyle({ borderTopColor: palette.border, borderTopLeftRadius: 12 });
  });

  it("tints a selected or overdue card", async () => {
    await render(
      <>
        <Card testID="selected" tint="selected" />
        <Card testID="overdue" tint="overdue" />
      </>,
      { wrapper: createWrapper() },
    );
    expect(screen.getByTestId("selected")).toHaveStyle({ backgroundColor: palette["brand-soft"] });
    expect(screen.getByTestId("overdue")).toHaveStyle({ backgroundColor: palette["expense-soft"] });
  });

  it("acts as a labelled button when pressable", async () => {
    const onPress = jest.fn();
    await render(<Card onPress={onPress} accessibilityLabel="Ver contas" />, { wrapper: createWrapper() });
    await userEvent.setup().press(screen.getByRole("button", { name: "Ver contas" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
