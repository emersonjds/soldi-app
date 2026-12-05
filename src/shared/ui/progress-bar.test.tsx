import { fireEvent, render, screen } from "@testing-library/react-native";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { ProgressBar } from "./progress-bar";

const layout = { nativeEvent: { layout: { width: 200, height: 6, x: 0, y: 0 } } };

describe("ProgressBar", () => {
  it("slides the brand indicator to the API percentage", async () => {
    await render(<ProgressBar value="32.0" />, { wrapper: createWrapper() });
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAccessibilityValue({ now: 32, min: 0, max: 100 });
    await fireEvent(bar, "layout", layout);
    expect(screen.getByTestId("progress-indicator")).toHaveStyle({
      transform: [{ translateX: -336 }],
      backgroundColor: palette.brand,
    });
  });

  it("fills the track at 100% in the income tone", async () => {
    await render(<ProgressBar value="100.0" tone="income" />, { wrapper: createWrapper() });
    const bar = screen.getByRole("progressbar");
    await fireEvent(bar, "layout", layout);
    expect(bar).toHaveAccessibilityValue({ now: 100 });
    expect(screen.getByTestId("progress-indicator")).toHaveStyle({
      transform: [{ translateX: -200 }],
      backgroundColor: palette.income,
    });
  });
});
