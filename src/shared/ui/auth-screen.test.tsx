import { render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";

import { AuthScreen } from "./auth-screen";
import { Text } from "./text";

jest.mock("react-native/Libraries/Components/Keyboard/KeyboardAvoidingView", () => {
  const { View } = jest.requireActual("react-native");
  return { __esModule: true, default: (props: object) => <View testID="keyboard-avoiding-view" {...props} /> };
});

describe("AuthScreen", () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ["ios", "padding"],
    ["android", "height"],
  ] as const)("keeps the form above the keyboard on %s with %s", async (platform, behavior) => {
    jest.replaceProperty(Platform, "OS", platform);

    await render(
      <AuthScreen>
        <Text>Form</Text>
      </AuthScreen>,
    );

    expect(screen.getByText("Form")).toBeOnTheScreen();
    expect(screen.getByTestId("keyboard-avoiding-view")).toHaveProp("behavior", behavior);
  });

  it("draws the brand mark above the name, like the web's stacked wordmark", async () => {
    const { toJSON } = await render(
      <AuthScreen>
        <Text>Form</Text>
      </AuthScreen>,
    );

    const tree = JSON.stringify(toJSON());
    expect(tree.match(/"r":/g)).toHaveLength(5);
    expect(tree.indexOf('"r":')).toBeLessThan(tree.indexOf("Soldi"));
  });
});
