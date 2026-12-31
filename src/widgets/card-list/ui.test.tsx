import { fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";

import type { Bill, BillOfMonth } from "@/entities/bill/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { CardList } from "./ui";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const cardOf = (name: string, closingDay: number, dueDay: number): Bill => ({
  id: `card-${name}`,
  category_id: "cards",
  name,
  amount: null,
  due_day: dueDay,
  closing_day: closingDay,
  active: true,
  variable: false,
});

const nubank = cardOf("Nubank", 8, 15);
const inter = cardOf("Inter", 20, 28);
const itau = cardOf("Itaú", 3, 10);
const rent: Bill = { ...nubank, id: "bill-rent", name: "Aluguel", amount: "1500.00", closing_day: null };

const rowOf = (owner: Bill, extra: Partial<BillOfMonth> = {}): BillOfMonth => ({
  bill_id: owner.id,
  name: owner.name,
  icon: "credit-card",
  color: "cat-7",
  amount: "0.00",
  due_date: `2026-11-${String(owner.due_day).padStart(2, "0")}`,
  paid: false,
  overdue: false,
  lands_on: null,
  is_card: true,
  variable: false,
  adjusted: false,
  skipped: false,
  ...extra,
});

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

const november = monthOf([
  rowOf(nubank, { amount: "1562.94" }),
  rowOf(inter, { amount: "312.40" }),
  rowOf(itau, { amount: "80.00", paid: true, payment_date: "2026-11-10", transaction_id: "tx-itau" }),
  // Carried from October: Mês shows it, the card's November fatura is the row above.
  rowOf(nubank, { amount: "99.00", due_date: "2026-10-15", overdue: true }),
]);

type Replies = { bills?: Bill[] | Error; month?: Schemas["MonthView"] | Error };

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const mockApi = ({ bills = [rent, nubank, inter, itau], month = november }: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    const reply = path === "/api/bills" ? bills : month;
    return reply instanceof Error ? Promise.reject(reply) : ok(reply);
  });

const renderList = async () => {
  await render(<CardList />, { wrapper: createWrapper() });
  return userEvent.setup();
};

describe("CardList", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 12, 12) });
    useSelectedMonth.getState().setMonth("2026-11");
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    useSelectedMonth.getState().reset();
  });

  it("lists only the cards, each with its closing and due days, its fatura and its status", async () => {
    mockApi();
    await renderList();

    expect(await screen.findByText("Fecha dia 8 · entra dia 15")).toBeOnTheScreen();
    expect(screen.queryByText("Aluguel")).not.toBeOnTheScreen();
    expect(screen.getByText("R$ 1.562,94")).toBeOnTheScreen();
    expect(screen.getByText("Fecha dia 20 · entra dia 28")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Nubank, Fecha dia 8 · entra dia 15" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Itaú, fatura paga" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Fatura paga")).toBeOnTheScreen();
    expect(screen.queryByText("R$ 99,00")).not.toBeOnTheScreen();
  });

  it("opens the payment from a settled fatura's amount", async () => {
    mockApi();
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: /^R\$\s80,00: ajustar valor pago de Itaú$/ }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-itau", month: "2026-11" },
    });
  });

  it("reads a fatura marked for a day ahead", async () => {
    mockApi({ month: monthOf([rowOf(nubank, { paid: true, payment_date: "2026-11-20" })]) });
    await renderList();

    expect(await screen.findByText("Marcada para 20/11")).toBeOnTheScreen();
  });

  it("reads a deleted fatura as out of the month's saldo, with no status", async () => {
    mockApi({ bills: [nubank], month: monthOf([rowOf(nubank, { amount: "500.00", skipped: true })]) });
    await renderList();

    expect(await screen.findByText("Fora do saldo de novembro")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Fatura /)).not.toBeOnTheScreen();
  });

  it("shows a card without spends this month at zero", async () => {
    mockApi({ bills: [nubank], month: monthOf([]) });
    await renderList();

    expect(await screen.findByText("R$ 0,00")).toBeOnTheScreen();
  });

  it("opens the card's fatura of the selected month", async () => {
    mockApi();
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: /^Nubank/ }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/cards/[id]",
      params: { id: "card-Nubank", month: "2026-11" },
    });
  });

  it("adds a card from the floating button", async () => {
    mockApi();
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Novo cartão" }));

    expect(router.push).toHaveBeenCalledWith("/cards/new");
  });

  it("invites the first card when there is none", async () => {
    mockApi({ bills: [rent] });
    const user = await renderList();

    expect(await screen.findByText("Nenhum cartão ainda")).toBeOnTheScreen();
    expect(screen.getByText("Cadastre o cartão para lançar compras nele e ver a fatura.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Adicionar cartão" }));

    expect(router.push).toHaveBeenCalledWith("/cards/new");
  });

  it("shows offline with a retry when the cards fail to load", async () => {
    mockApi({ bills: new TypeError("Network request failed") });
    await renderList();

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeOnTheScreen();
  });

  it("keeps the cards and retries inline when the month fails", async () => {
    const get = mockApi({ month: new TypeError("Network request failed") });
    const user = await renderList();

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    expect(screen.getByText("Nubank")).toBeOnTheScreen();
    expect(screen.queryByText("R$ 0,00")).not.toBeOnTheScreen();
    get.mockImplementation(() => ok(november));
    await user.press(screen.getByText("Tentar de novo"));

    expect(await screen.findByText("R$ 1.562,94")).toBeOnTheScreen();
  });

  it("refetches the cards and the month on pull to refresh", async () => {
    const get = mockApi();
    await renderList();
    await screen.findByText("R$ 1.562,94");
    get.mockClear();

    await fireEvent(screen.getByTestId("card-list"), "refresh");

    expect(get).toHaveBeenCalledWith("/api/bills", expect.anything());
    expect(get).toHaveBeenCalledWith("/api/months/{month}", expect.anything());
  });
});
