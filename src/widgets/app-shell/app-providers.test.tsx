import { render, screen } from "@testing-library/react-native";

import { Text } from "@/shared/ui/text";

import { AppProviders } from "./app-providers";

describe("AppProviders", () => {
  it("renders content inside the providers", async () => {
    await render(
      <AppProviders>
        <Text>Mês</Text>
      </AppProviders>,
    );
    expect(screen.getByText("Mês")).toBeOnTheScreen();
  });
});
