import { render, screen } from "@testing-library/react-native";
import { Text } from "tamagui";

import { AppProviders } from "./app-providers";

describe("AppProviders", () => {
  it("renders Tamagui content inside the providers", async () => {
    await render(
      <AppProviders>
        <Text color="foreground">Mês</Text>
      </AppProviders>,
    );
    expect(screen.getByText("Mês")).toBeOnTheScreen();
  });
});
