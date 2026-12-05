import { render, screen } from "@testing-library/react-native";
import { Text } from "tamagui";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { ListRow } from "./list-row";

describe("ListRow", () => {
  it("shows the category icon, title, caption and trailing node", async () => {
    await render(
      <ListRow
        icon="wifi"
        color="cat-3"
        title="Internet Fibra"
        caption="Vence dia 10/11"
        trailing={<Text>R$ 149,90</Text>}
      />,
      { wrapper: createWrapper() },
    );
    expect(screen.getByTestId("category-glyph", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText("Internet Fibra")).toHaveStyle({ color: palette.foreground });
    expect(screen.getByText("Vence dia 10/11")).toBeOnTheScreen();
    expect(screen.getByText("R$ 149,90")).toBeOnTheScreen();
  });

  it("mutes the title of a row that has not happened yet", async () => {
    await render(<ListRow icon="tv" color="cat-5" title="Netflix" caption="Previsto" muted />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByText("Netflix")).toHaveStyle({ color: palette["muted-foreground"] });
  });

  it("tints an overdue row and marks its caption with a clock", async () => {
    await render(
      <ListRow testID="row" icon="car" color="cat-2" title="Seguro Auto" caption="Venceu dia 02/11" tint="overdue" />,
      {
        wrapper: createWrapper(),
      },
    );
    expect(screen.getByTestId("row")).toHaveStyle({ backgroundColor: palette["expense-soft"] });
    expect(screen.getByTestId("overdue-clock", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("keeps a plain row untinted and without the clock", async () => {
    await render(<ListRow testID="row" icon="car" color="cat-2" title="Seguro Auto" />, { wrapper: createWrapper() });
    expect(screen.getByTestId("row")).not.toHaveStyle({ backgroundColor: palette["expense-soft"] });
    expect(screen.queryByTestId("overdue-clock", { includeHiddenElements: true })).toBeNull();
  });
});
