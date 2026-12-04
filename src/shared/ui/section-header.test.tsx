import { render, screen } from "@testing-library/react-native";
import { Text } from "tamagui";

import { createWrapper } from "@/shared/testing/providers";

import { SectionHeader } from "./section-header";

describe("SectionHeader", () => {
  it("shows the title as a header with its caption and trailing node", async () => {
    await render(<SectionHeader title="Contas do mês" caption="3 a vencer" trailing={<Text>Ver todas</Text>} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByRole("header", { name: "Contas do mês" })).toBeOnTheScreen();
    expect(screen.getByText("3 a vencer")).toBeOnTheScreen();
    expect(screen.getByText("Ver todas")).toBeOnTheScreen();
  });

  it("works with the title alone", async () => {
    await render(<SectionHeader title="Termômetro" />, { wrapper: createWrapper() });
    expect(screen.getByRole("header", { name: "Termômetro" })).toBeOnTheScreen();
  });
});
