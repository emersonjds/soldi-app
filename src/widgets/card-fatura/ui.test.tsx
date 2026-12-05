import { render, screen, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";
import type { ReactNode } from "react";

import type { Bill, BillOfMonth } from "@/entities/bill/model";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { CardFatura } from "./ui";

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  // The header's right button, rendered inline so a test can press it.
  Stack: { Screen: ({ options }: { options: { headerRight?: () => ReactNode } }) => options.headerRight?.() ?? null },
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

type Replies = { fatura?: Schemas["CardFatura"] | Error; month?: Schemas["MonthView"]; bills?: Bill[] };

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const mockApi = ({ fatura: faturaReply = fatura, month = monthOf([row]), bills = [nubank] }: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/bills") return ok(bills);
    if (path === "/api/months/{month}") return ok(month);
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

  it("shows the server's total, the status and the fatura's days", async () => {
    mockApi();
    await renderFatura();

    expect(await screen.findByText("Fatura de novembro")).toBeOnTheScreen();
    expect(screen.getByLabelText("1.562 reais e 94 centavos")).toBeOnTheScreen();
    expect(screen.getByLabelText("Fatura fechada")).toBeOnTheScreen();
    expect(await screen.findByText("Vence dia 15/11 · fecha dia 08/11")).toBeOnTheScreen();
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

    expect(await screen.findByLabelText("Fatura paga")).toBeOnTheScreen();
  });

  it("says when the card has no compras this month, with nothing to pay", async () => {
    mockApi({ fatura: { ...fatura, total: "0.00", entries: [] }, month: monthOf([]) });
    await renderFatura();

    expect(await screen.findByText("Nenhuma compra neste cartão em novembro.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Pagar fatura" })).not.toBeOnTheScreen();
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

  it("skips the dates and the status of a card no longer listed", async () => {
    mockApi({ bills: [] });
    await renderFatura();

    expect(await screen.findByText("Fatura de novembro")).toBeOnTheScreen();
    expect(screen.queryByText(/^Vence dia/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Fatura /)).not.toBeOnTheScreen();
  });
});
