import { render, screen, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";
import type { ReactNode } from "react";

import type { Bill, BillOfMonth } from "@/entities/bill/model";
import { EditCardSheet } from "@/features/edit-card/ui";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { CardFatura } from "./ui";

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  // The header's title and right button, rendered inline so a test can read and press them.
  Stack: {
    Screen: ({ options }: { options: { title: string; headerRight?: () => ReactNode } }) => {
      const { createElement, Fragment } = jest.requireActual<typeof import("react")>("react");
      const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
      return createElement(Fragment, null, createElement(Text, null, options.title), options.headerRight?.());
    },
  },
}));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const nubank: Bill = {
  id: "card-nubank",
  category_id: "cards",
  name: "Nubank",
  amount: null,
  due_day: 15,
  closing_day: 8,
  active: true,
  variable: false,
};

const category = (name: string, icon: string): Schemas["Transaction"]["category"] => ({
  id: `cat-${name}`,
  name,
  kind: "daily",
  color: "cat-3",
  icon,
  is_card_group: false,
  is_savings: false,
});

const spend = (id: string, date: string, amount: string, extra: Partial<Schemas["Transaction"]> = {}) => ({
  id,
  date,
  amount,
  kind: "daily" as const,
  category: category("Eletrônicos", "laptop"),
  ...extra,
});

const notebook = spend("tx-1", "2026-11-07", "100.00", {
  note: "Notebook",
  series: { id: "series-1", position: 2, total: 10, last_date: "2027-07-07", every: "month", open_ended: false },
});
const ifood = spend("tx-2", "2026-11-07", "58.90", { note: "iFood", category: category("Restaurantes", "utensils") });
const pharmacy = spend("tx-3", "2026-11-02", "37.20", { note: "Farmácia", category: category("Saúde", "pill") });

const fatura: Schemas["CardFatura"] = {
  month: "2026-11",
  total: "1562.94",
  carried: "0.00",
  paid: "0.00",
  entries: [notebook, ifood, pharmacy],
  ahead: [],
};

const row: BillOfMonth = {
  bill_id: "card-nubank",
  name: "Nubank",
  icon: "credit-card",
  color: "cat-7",
  amount: "1562.94",
  due_date: "2026-11-15",
  paid: false,
  overdue: false,
  lands_on: "2026-11-15",
  is_card: true,
  variable: false,
  adjusted: false,
  skipped: false,
};

const monthOf = (rows: BillOfMonth[]): Schemas["MonthView"] => ({
  month: "2026-11",
  balance_today: "0.00",
  balance_today_tier: "green",
  projected_balance: "0.00",
  projected_tier: "green",
  bills_of_month: rows,
  days: [],
  savings: { saved: "0.00" },
  totals: { income: "0.00", performance: "0.00", saved: "0.00", spent: "0.00" },
});

type Replies = { fatura?: Schemas["CardFatura"] | Error; month?: Schemas["MonthView"] | Error | null; bills?: Bill[] };

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const mockApi = ({ fatura: faturaReply = fatura, month = monthOf([row]), bills = [nubank] }: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/bills") return ok(bills);
    if (path === "/api/months/{month}") {
      if (month === null) return new Promise(() => undefined);
      return month instanceof Error ? Promise.reject(month) : ok(month);
    }
    return faturaReply instanceof Error ? Promise.reject(faturaReply) : ok(faturaReply);
  });

const renderFatura = async () => {
  await render(<CardFatura cardId="card-nubank" month="2026-11" />, { wrapper: createWrapper() });
  return userEvent.setup();
};

describe("CardFatura", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 12, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("shows the server's total, the day it leaves the saldo and the day it closes", async () => {
    mockApi();
    await renderFatura();

    expect(await screen.findByText("Fatura de novembro")).toBeOnTheScreen();
    expect(screen.getByLabelText("1.562 reais e 94 centavos")).toBeOnTheScreen();
    expect(await screen.findByText("Entra dia 15/11")).toBeOnTheScreen();
    expect(screen.getByText("Fecha dia 08/11")).toBeOnTheScreen();
    expect(screen.queryByText(/vence|vencid|atrasad|fechada|aberta/i)).not.toBeOnTheScreen();
  });

  it("says what a part paid fatura leaves for the next one", async () => {
    mockApi({
      fatura: { ...fatura, total: "500.00", paid: "300.00" },
      month: monthOf([{ ...row, paid: true, payment_date: "2026-11-10" }]),
    });
    await renderFatura();

    expect(
      await screen.findByText(/^Pagou R\$\s300,00 · R\$\s200,00 vai para a fatura de dezembro$/),
    ).toBeOnTheScreen();
  });

  it("says a deleted payment sent the total to the next fatura, with nothing to pay", async () => {
    mockApi({ fatura: { ...fatura, total: "500.00" }, month: monthOf([{ ...row, skipped: true }]) });
    await renderFatura();

    expect(await screen.findByText(/^R\$\s500,00 foi para a fatura de dezembro$/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pagar fatura" })).toBeDisabled();
  });

  it("lists the compras by day, a parcela with its badge", async () => {
    mockApi();
    await renderFatura();

    expect(await screen.findByText("Notebook")).toBeOnTheScreen();
    expect(screen.getByText(/2\/10/)).toBeOnTheScreen();
    expect(screen.getByText("iFood")).toBeOnTheScreen();
    expect(screen.getByText("Farmácia")).toBeOnTheScreen();
    expect(screen.getByText("sáb, 7 nov")).toBeOnTheScreen();
    expect(screen.getByText("seg, 2 nov")).toBeOnTheScreen();
  });

  it("opens a compra to edit it", async () => {
    mockApi();
    const user = await renderFatura();

    const [first] = await screen.findAllByTestId("transaction-row");
    await user.press(first);

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-1", month: "2026-11" },
    });
  });

  it("shows what the last fatura carried into this one", async () => {
    mockApi({ fatura: { ...fatura, carried: "40.00" } });
    await renderFatura();

    const carried = await screen.findByTestId("fatura-carried");
    expect(within(carried).getByText("Restante da fatura de outubro")).toBeOnTheScreen();
    expect(within(carried).getByText("R$ 40,00")).toBeOnTheScreen();
  });

  it("is Paga once the month's row is paid", async () => {
    mockApi({ month: monthOf([{ ...row, paid: true }]) });
    await renderFatura();

    expect(await screen.findByText("Paga")).toBeOnTheScreen();
  });

  it("opens its payment to adjust what was paid", async () => {
    mockApi({ month: monthOf([{ ...row, paid: true, payment_date: "2026-11-10", transaction_id: "tx-fatura" }]) });
    const user = await renderFatura();

    await user.press(await screen.findByRole("link", { name: "Ajustar valor pago" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-fatura", month: "2026-11" },
    });
  });

  it("is Marcada para the day of a payment dated ahead, matched by the fatura's own month", async () => {
    const october = { ...row, due_date: "2026-10-15", paid: true, payment_date: "2026-11-05" };
    mockApi({ month: monthOf([october, { ...row, paid: true, payment_date: "2026-11-20" }]) });
    await renderFatura();

    expect(await screen.findByText("Marcada para 20/11")).toBeOnTheScreen();
    expect(screen.queryByText("Paga")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pagar fatura" })).toBeDisabled();
  });

  it("says when the card has no compras this month, with nothing to pay", async () => {
    mockApi({ fatura: { ...fatura, total: "0.00", entries: [] }, month: monthOf([]) });
    await renderFatura();

    expect(await screen.findByText("Nenhuma compra neste cartão em novembro.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Pagar fatura" })).not.toBeOnTheScreen();
  });

  it("shows the new name and days under the sheet once Editar cartão is saved", async () => {
    mockApi();
    const renamed = { ...nubank, name: "Roxinho", closing_day: 5, due_day: 15 };
    jest.spyOn(api, "PATCH").mockImplementation(() => {
      mockApi({ bills: [renamed], month: monthOf([{ ...row, name: "Roxinho" }]) });
      return Promise.resolve({ data: renamed, error: undefined, response: new Response() });
    });
    const onClose = jest.fn();
    await render(
      <>
        <CardFatura cardId="card-nubank" month="2026-11" />
        <EditCardSheet card={{ ...nubank, closing_day: 8 }} onClose={onClose} onDeleted={jest.fn()} />
      </>,
      { wrapper: createWrapper() },
    );
    const user = userEvent.setup();
    expect(await screen.findByText("Fecha dia 08/11")).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Fecha dia 05/11")).toBeOnTheScreen();
    expect(screen.getByText("Roxinho")).toBeOnTheScreen();
    expect(screen.queryByText("Nubank")).not.toBeOnTheScreen();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("pins Pagar fatura under the compras", async () => {
    mockApi();
    await renderFatura();

    expect(await screen.findByRole("button", { name: "Pagar fatura" })).toBeEnabled();
  });

  it("edits the card from the header", async () => {
    mockApi();
    const user = await renderFatura();

    await user.press(await screen.findByRole("button", { name: "Editar cartão" }));

    expect(router.push).toHaveBeenCalledWith({ pathname: "/cards/[id]/edit", params: { id: "card-nubank" } });
  });

  it("shows offline with a retry when the fatura fails to load", async () => {
    mockApi({ fatura: new TypeError("Network request failed") });
    await renderFatura();

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeOnTheScreen();
  });

  it("holds the status and Pagar fatura until the month loads", async () => {
    mockApi({ month: null });
    await renderFatura();

    expect(await screen.findByText("Fecha dia 08/11")).toBeOnTheScreen();
    expect(screen.queryByText(/^(Entra dia|Paga$)/)).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Pagar fatura" })).not.toBeOnTheScreen();
  });

  it("keeps the compras and retries the month inline when it fails", async () => {
    const get = mockApi({ month: new TypeError("Network request failed") });
    const user = await renderFatura();

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    expect(screen.getByText("Notebook")).toBeOnTheScreen();
    expect(screen.queryByText(/^(Entra dia|Paga$)/)).not.toBeOnTheScreen();
    get.mockImplementation((path) =>
      ok(path === "/api/bills" ? [nubank] : path === "/api/months/{month}" ? monthOf([row]) : fatura),
    );
    await user.press(screen.getByText("Tentar de novo"));

    expect(await screen.findByRole("button", { name: "Pagar fatura" })).toBeEnabled();
  });

  it("titles an archived card's fatura from the month's row, with its due day, still payable", async () => {
    mockApi({ bills: [] });
    await renderFatura();

    expect(await screen.findByText("Fatura de Nubank")).toBeOnTheScreen();
    expect(await screen.findByText("Entra dia 15/11")).toBeOnTheScreen();
    expect(screen.queryByText(/^Fecha dia/)).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Editar cartão" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pagar fatura" })).toBeEnabled();
  });

  it("titles a fatura with neither card nor row as of a deleted card", async () => {
    mockApi({ bills: [], month: monthOf([]) });
    await renderFatura();

    expect(await screen.findByText("Fatura de cartão excluído")).toBeOnTheScreen();
    expect(screen.queryByText(/^(Entra|Fecha) dia/)).not.toBeOnTheScreen();
  });
});
