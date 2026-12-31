import { fireEvent, render, screen } from "@testing-library/react-native";

import { createWrapper } from "@/shared/testing/providers";

import { transactionsMockFixture } from "./fixtures";
import { TransactionRow } from "./ui";

jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const byId = (id: string) => {
  const found = transactionsMockFixture.find((transaction) => transaction.id === id);
  if (!found) throw new Error(`no fixture ${id}`);
  return found;
};

const renderRow = (id: string) => render(<TransactionRow transaction={byId(id)} />, { wrapper: createWrapper() });

describe("TransactionRow", () => {
  it("shows an income with a plus sign and the Entrada caption", async () => {
    await renderRow("tx-02");

    expect(screen.getByText("Salário")).toBeOnTheScreen();
    expect(screen.getByText("Entrada")).toBeOnTheScreen();
    expect(screen.getByText("+R$ 6.361,60")).toBeOnTheScreen();
  });

  it("names a bill payment Conta and an everyday spend Diário", async () => {
    await renderRow("tx-01");
    expect(screen.getByText("Conta")).toBeOnTheScreen();
    expect(screen.getByText("R$ 2.259,56")).toBeOnTheScreen();

    await renderRow("tx-12");
    expect(screen.getByText("Diário")).toBeOnTheScreen();
  });

  it("badges the position of an entry in its series", async () => {
    await renderRow("tx-08");
    expect(screen.getByText("Diário · ↻ 3/12")).toBeOnTheScreen();
  });

  it("badges an open-ended series with its cadence", async () => {
    const netflix = byId("tx-08");
    const series = { id: "series-open", position: 1, total: 1, last_date: "2027-11-09", every: "month" as const };
    await render(<TransactionRow transaction={{ ...netflix, series: { ...series, open_ended: true } }} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByText("Diário · ↻ Todo mês")).toBeOnTheScreen();
  });

  it("mutes a future entry as Previsto", async () => {
    await renderRow("tx-14");

    expect(screen.getByText("Previsto")).toBeOnTheScreen();
    expect(screen.getByText("Luz (Enel)")).toHaveProp("className", expect.stringContaining("text-muted-foreground"));
    expect(screen.getByText("R$ 284,10")).toHaveProp("className", expect.stringContaining("text-muted-foreground"));
  });
});

describe("TransactionRow of a bill payment", () => {
  const payment = { ...byId("tx-01"), date: "2026-11-04", recurring_bill_id: "bill-1", bill_month: "2026-10" };
  const renderPayment = (extra: Partial<typeof payment>) =>
    render(<TransactionRow transaction={{ ...payment, ...extra }} />, { wrapper: createWrapper() });

  it("names the month it settles when dated in another", async () => {
    await renderPayment({});
    expect(screen.getByText("Conta · Conta de outubro")).toBeOnTheScreen();

    await renderPayment({ date: "2027-01-04", bill_month: "2026-12" });
    expect(screen.getByText("Previsto · Conta de dezembro")).toBeOnTheScreen();
  });

  it("words a card's payment as Fatura", async () => {
    await renderPayment({ category: { ...payment.category, is_card_group: true } });
    expect(screen.getByText("Conta · Fatura de outubro")).toBeOnTheScreen();
  });

  it("adds nothing when dated in the month it settles", async () => {
    await renderPayment({ bill_month: "2026-11" });
    expect(screen.getByText("Conta")).toBeOnTheScreen();
  });
});

describe("TransactionRow press", () => {
  it("is a button that hands back its entry when onPress is given", async () => {
    const onPress = jest.fn();
    await render(<TransactionRow transaction={byId("tx-12")} onPress={onPress} />, { wrapper: createWrapper() });

    await fireEvent.press(screen.getByRole("button", { name: /Pão de Açúcar/ }));

    expect(onPress).toHaveBeenCalledWith(byId("tx-12"));
  });

  it("is no button without onPress", async () => {
    await renderRow("tx-12");
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });
});
