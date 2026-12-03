import { act, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { PrivacyCover } from "./privacy-cover";

describe("PrivacyCover", () => {
  let changeAppState: (status: AppStateStatus) => void = () => undefined;
  const removeListener = jest.fn();

  beforeEach(() => {
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      changeAppState = listener;
      return { remove: removeListener };
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it("shows nothing while the app is in the foreground", async () => {
    await render(<PrivacyCover />);

    expect(screen.queryByTestId("privacy-cover")).toBeNull();
  });

  it("covers the screen as soon as the app leaves the foreground, so the app switcher shows no money", async () => {
    await render(<PrivacyCover />);

    await act(async () => changeAppState("inactive"));
    expect(screen.getByTestId("privacy-cover")).toBeOnTheScreen();
    await act(async () => changeAppState("background"));
    expect(screen.getByTestId("privacy-cover")).toBeOnTheScreen();
  });

  it("uncovers when the app comes back", async () => {
    await render(<PrivacyCover />);

    await act(async () => changeAppState("background"));
    await act(async () => changeAppState("active"));

    expect(screen.queryByTestId("privacy-cover")).toBeNull();
  });

  it("stops listening when unmounted", async () => {
    const { unmount } = await render(<PrivacyCover />);

    await unmount();

    expect(removeListener).toHaveBeenCalled();
  });
});
