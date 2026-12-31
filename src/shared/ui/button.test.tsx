import { render, screen } from "@testing-library/react-native";

import { Badge } from "./badge";
import { Button } from "./button";
import { Text } from "./text";

describe("destructive surfaces", () => {
  it.each([
    ["button", Button],
    ["badge", Badge],
  ])("labels the %s in the color that reads on it in both themes", async (_name, Surface) => {
    await render(
      <Surface variant="destructive">
        <Text>Excluir</Text>
      </Surface>,
    );

    expect(screen.getByText("Excluir")).toHaveProp("className", expect.stringContaining("text-primary-foreground"));
  });
});
