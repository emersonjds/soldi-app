import { render, screen, userEvent } from "@testing-library/react-native";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { AlertBanner } from "./alert-banner";

describe("AlertBanner", () => {
  it("shows the warning icon and text on the overdue tint", async () => {
    await render(
      <AlertBanner text="Dia 23 fica no vermelho: R$ -675,00" linkLabel="Ver o dia ›" onLinkPress={jest.fn()} />,
      { wrapper: createWrapper() },
    );
    expect(screen.getByTestId("alert-icon", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText("Dia 23 fica no vermelho: R$ -675,00")).toBeOnTheScreen();
    expect(screen.getByTestId("alert-banner")).toHaveStyle({ backgroundColor: palette["expense-soft"] });
  });

  it("fires onLinkPress from its labelled link", async () => {
    const onLinkPress = jest.fn();
    await render(<AlertBanner text="Dia 23 fica no vermelho" linkLabel="Ver o dia ›" onLinkPress={onLinkPress} />, {
      wrapper: createWrapper(),
    });
    const link = screen.getByRole("link", { name: "Ver o dia" });
    expect(link).toHaveProp("hitSlop", 12);
    await userEvent.setup().press(link);
    expect(onLinkPress).toHaveBeenCalledTimes(1);
  });
});
