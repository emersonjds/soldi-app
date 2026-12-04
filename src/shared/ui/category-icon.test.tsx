import { render, screen } from "@testing-library/react-native";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { CategoryIcon } from "./category-icon";

describe("CategoryIcon", () => {
  it("draws the category's glyph in the brand foreground color", async () => {
    await render(<CategoryIcon icon="shopping-cart" color="cat-3" />, { wrapper: createWrapper() });
    expect(screen.getByTestId("category-glyph", { includeHiddenElements: true })).toHaveProp(
      "stroke",
      palette["brand-foreground"],
    );
  });

  it("falls back to a plain color dot for an unknown icon or color", async () => {
    await render(<CategoryIcon icon="not-a-lucide-name" color="cat-99" />, { wrapper: createWrapper() });
    expect(screen.queryByTestId("category-glyph", { includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(screen.getByTestId("category-dot", { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
