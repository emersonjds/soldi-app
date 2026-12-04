import { render, screen } from "@testing-library/react-native";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { Money } from "./money";

describe("Money", () => {
  it("never prefixes a plus on a zero or negative income", async () => {
    await render(<Money amount="-50.00" tone="income" />, { wrapper: createWrapper() });
    expect(screen.getByLabelText("menos 50 reais")).toHaveTextContent("-R$ 50,00");
    await render(<Money amount="0.00" tone="income" />, { wrapper: createWrapper() });
    expect(screen.getByLabelText("0 reais")).toHaveTextContent("R$ 0,00");
  });

  it("reads the amount in words for the screen reader", async () => {
    await render(<Money amount="1842.10" />, { wrapper: createWrapper() });
    expect(screen.getByLabelText("1.842 reais e 10 centavos")).toHaveTextContent("R$ 1.842,10");
  });

  it("speaks one real, whole reais, cents only and negatives in pt-BR", async () => {
    await render(
      <>
        <Money amount="1.00" />
        <Money amount="250.00" />
        <Money amount="0.05" />
        <Money amount="-312.40" />
      </>,
      { wrapper: createWrapper() },
    );
    expect(screen.getByLabelText("1 real")).toBeOnTheScreen();
    expect(screen.getByLabelText("250 reais")).toBeOnTheScreen();
    expect(screen.getByLabelText("5 centavos")).toBeOnTheScreen();
    expect(screen.getByLabelText("menos 312 reais e 40 centavos")).toBeOnTheScreen();
  });

  it("prefixes income with a plus in the income color", async () => {
    await render(<Money amount="6361.60" tone="income" />, { wrapper: createWrapper() });
    const money = screen.getByLabelText("mais 6.361 reais e 60 centavos");
    expect(money).toHaveTextContent("+R$ 6.361,60");
    expect(screen.getByText("+R$ 6.361,60")).toHaveStyle({ color: palette["income-text"] });
  });

  it("colors expense and muted amounts", async () => {
    await render(
      <>
        <Money amount="149.90" tone="expense" />
        <Money amount="20.00" tone="muted" />
      </>,
      { wrapper: createWrapper() },
    );
    expect(screen.getByText("R$ 149,90")).toHaveStyle({ color: palette["expense-text"] });
    expect(screen.getByText("R$ 20,00")).toHaveStyle({ color: palette["muted-foreground"] });
  });

  it("draws the hero size with smaller raised cents", async () => {
    await render(<Money amount="1842.10" size="hero" />, { wrapper: createWrapper() });
    expect(screen.getByText("R$ 1.842")).toHaveStyle({ fontSize: 44 });
    expect(screen.getByText(",10")).toHaveStyle({ fontSize: 24 });
  });

  it("draws the card size at 28", async () => {
    await render(<Money amount="284.10" size="card" />, { wrapper: createWrapper() });
    expect(screen.getByText("R$ 284,10")).toHaveStyle({ fontSize: 28 });
  });
});
