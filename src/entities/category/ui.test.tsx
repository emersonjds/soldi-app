import { render, screen, userEvent } from "@testing-library/react-native";

import type { Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { CategoryChips } from "./ui";

const category = (name: string): Schemas["Category"] => ({
  id: `id-${name}`,
  name,
  kind: "bill",
  color: "cat-3",
  icon: "house",
  is_card_group: false,
  is_savings: false,
});

describe("CategoryChips", () => {
  it("lists the categories and hands back the pressed one", async () => {
    const onSelect = jest.fn();
    await render(
      <CategoryChips
        categories={[category("Aluguel"), category("Internet")]}
        selectedId="id-Aluguel"
        onSelect={onSelect}
      />,
      { wrapper: createWrapper() },
    );

    expect(screen.getByText("Aluguel")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByText("Internet"));

    expect(onSelect).toHaveBeenCalledWith("id-Internet");
  });
});
