import { render, screen } from "@testing-library/react-native";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { Skeleton } from "./skeleton";

describe("Skeleton", () => {
  it("draws a full-width block by default, hidden from screen readers", async () => {
    await render(<Skeleton />, { wrapper: createWrapper() });
    expect(screen.getByTestId("skeleton", { includeHiddenElements: true })).toHaveStyle({
      backgroundColor: palette.muted,
      height: 72,
      width: "100%",
    });
    expect(screen.queryByTestId("skeleton")).toBeNull();
  });

  it("draws a text line and a circle", async () => {
    await render(
      <>
        <Skeleton shape="line" width={120} />
        <Skeleton shape="circle" />
      </>,
      { wrapper: createWrapper() },
    );
    const [line, circle] = screen.getAllByTestId("skeleton", { includeHiddenElements: true });
    expect(line).toHaveStyle({ height: 12, width: 120 });
    expect(circle).toHaveStyle({ height: 40, width: 40 });
  });
});
