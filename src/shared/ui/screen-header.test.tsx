import { render, screen, userEvent } from "@testing-library/react-native";

import { createWrapper } from "@/shared/testing/providers";

import { ScreenHeader } from "./screen-header";

describe("ScreenHeader", () => {
  it("shows only the title when there is no avatar action", async () => {
    await render(<ScreenHeader title="Ajustes" />, { wrapper: createWrapper() });
    expect(screen.getByRole("header", { name: "Ajustes" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Minha conta" })).not.toBeOnTheScreen();
  });

  it("keeps the title on a 32 pt line", async () => {
    await render(<ScreenHeader title="Mês" />, { wrapper: createWrapper() });
    expect(screen.getByRole("header", { name: "Mês" })).toHaveStyle({ lineHeight: 32 });
  });

  it("opens the account from the avatar", async () => {
    const onAvatarPress = jest.fn();
    await render(<ScreenHeader title="Mês" onAvatarPress={onAvatarPress} />, { wrapper: createWrapper() });
    await userEvent.setup().press(screen.getByRole("button", { name: "Minha conta" }));
    expect(onAvatarPress).toHaveBeenCalledTimes(1);
  });
});
