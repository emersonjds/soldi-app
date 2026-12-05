import { render, screen } from "@testing-library/react-native";

import { Text } from "@/shared/ui/text";

import { AppProviders } from "./app-providers";

const mockUseFonts = jest.fn((_fonts: Record<string, number>): [boolean, Error | null] => [true, null]);
jest.mock("@expo-google-fonts/inter", () => ({
  useFonts: (fonts: Record<string, number>) => mockUseFonts(fonts),
  Inter_400Regular: 1,
  Inter_500Medium: 2,
  Inter_600SemiBold: 3,
  Inter_700Bold: 4,
}));

describe("AppProviders", () => {
  it("waits for the Inter weights before rendering", async () => {
    mockUseFonts.mockReturnValueOnce([false, null]);
    await render(
      <AppProviders>
        <Text>Mês</Text>
      </AppProviders>,
    );
    expect(screen.queryByText("Mês")).not.toBeOnTheScreen();
    expect(Object.keys(mockUseFonts.mock.calls[0][0])).toEqual([
      "Inter_400Regular",
      "Inter_500Medium",
      "Inter_600SemiBold",
      "Inter_700Bold",
    ]);
  });

  it("falls back to the system font when Inter fails to load", async () => {
    mockUseFonts.mockReturnValueOnce([false, new Error("font missing")]);
    await render(
      <AppProviders>
        <Text>Mês</Text>
      </AppProviders>,
    );
    expect(screen.getByText("Mês")).toBeOnTheScreen();
  });

  it("renders content inside the providers", async () => {
    await render(
      <AppProviders>
        <Text>Mês</Text>
      </AppProviders>,
    );
    expect(screen.getByText("Mês")).toBeOnTheScreen();
  });
});
