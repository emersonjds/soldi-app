import { fireEvent, render, screen } from "@testing-library/react-native";
import { Receipt } from "lucide-react-native";

import { createWrapper } from "@/shared/testing/providers";

import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
  it("shows the title, body and a call to action", async () => {
    const onPress = jest.fn();
    await render(
      <EmptyState
        icon={Receipt}
        title="Nada lançado ainda"
        body="Toque em + para lançar o primeiro gasto."
        action={{ label: "Lançar", onPress }}
      />,
      { wrapper: createWrapper() },
    );
    expect(screen.getByRole("header", { name: "Nada lançado ainda" })).toBeOnTheScreen();
    expect(screen.getByText("Toque em + para lançar o primeiro gasto.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Lançar" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("works inline in a card without a call to action", async () => {
    await render(
      <EmptyState variant="card-inline" icon={Receipt} title="Sem contas" body="Nenhuma conta neste mês." />,
      {
        wrapper: createWrapper(),
      },
    );
    expect(screen.getByText("Sem contas")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
