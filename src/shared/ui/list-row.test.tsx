import { render, screen } from "@testing-library/react-native";

import { createWrapper } from "@/shared/testing/providers";

import { ListRow } from "./list-row";
import { Text } from "./text";

describe("ListRow", () => {
  it("shows the category icon, title, caption and trailing node", async () => {
    await render(
      <ListRow
        icon="wifi"
        color="cat-3"
        title="Internet Fibra"
        caption="Dia 10 · entra sozinha"
        trailing={<Text>R$ 149,90</Text>}
      />,
      { wrapper: createWrapper() },
    );
    expect(screen.getByTestId("category-glyph", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText("Internet Fibra")).toBeOnTheScreen();
    expect(screen.getByText("Dia 10 · entra sozinha")).toBeOnTheScreen();
    expect(screen.getByText("R$ 149,90")).toBeOnTheScreen();
  });

  it("mutes the title of a row that has not happened yet", async () => {
    await render(<ListRow icon="tv" color="cat-5" title="Netflix" caption="Previsto" muted />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByText("Netflix")).toHaveProp("className", expect.stringContaining("text-muted-foreground"));
  });
});
