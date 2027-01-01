import { FlashList } from "@shopify/flash-list";
import { render, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";

import { monthViewFixture } from "@/entities/month/fixtures";
import { useSelectedMonth } from "@/entities/month/selected-month";
import {
  savingsCategoriesFixture,
  savingsEntriesFixture,
  transactionsMockFixture,
} from "@/entities/transaction/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { TransactionList } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("@shopify/flash-list", () => {
  const actual = jest.requireActual("@shopify/flash-list");
  const { createElement } = jest.requireActual("react");
  return { ...actual, FlashList: jest.fn((props) => createElement(actual.FlashList, props)) };
});
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });
const offline = new TypeError("Network request failed");
const market = transactionsMockFixture.find((transaction) => transaction.note === "Pão de Açúcar")?.category;

type Replies = { month?: Schemas["MonthView"]; transactions?: Schemas["Transaction"][] | Error | "pending" };

const mockApi = ({ month = monthViewFixture, transactions = transactionsMockFixture }: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/categories") return ok([market]);
    if (path !== "/api/transactions") return ok(month);
    if (transactions === "pending") return new Promise(() => undefined);
    return transactions instanceof Error ? Promise.reject(transactions) : ok(transactions);
  });

const renderList = async (props: { day?: string; categoryId?: string } = {}) => {
  await render(<TransactionList {...props} />, { wrapper: createWrapper() });
  return userEvent.setup();
};

describe("TransactionList", () => {
  beforeEach(() => useSelectedMonth.setState({ month: "2026-11" }));
  afterEach(() => jest.restoreAllMocks());

  it("lists the whole selected month with sticky day headers", async () => {
    const spy = mockApi();
    await renderList();

    expect(await screen.findByText("Luz (Enel)")).toBeOnTheScreen();
    expect(screen.getByText("Pão de Açúcar")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Tirar filtro")).not.toBeOnTheScreen();
    expect(jest.mocked(FlashList).mock.lastCall?.[0].stickyHeaderIndices).toEqual([0, 3, 8, 12, 16]);
    expect(spy).toHaveBeenCalledWith("/api/transactions", {
      params: { query: { month: "2026-11", category_id: undefined } },
    });
  });

  it("reads a resgate as money back and a deposit as Guardado, never Entrada or Conta", async () => {
    const { deposit, withdrawal } = savingsEntriesFixture;
    jest.spyOn(api, "GET").mockImplementation((path) => {
      if (path === "/api/categories") return ok(savingsCategoriesFixture);
      return ok(path === "/api/transactions" ? [deposit, withdrawal] : monthViewFixture);
    });
    await renderList();

    expect(await screen.findByText("Resgate › Viagem")).toBeOnTheScreen();
    expect(screen.getByText("Voltou pra conta")).toBeOnTheScreen();
    expect(screen.getByText("Economia › Viagem")).toBeOnTheScreen();
    expect(screen.getByText("Guardado")).toBeOnTheScreen();
    expect(screen.queryByText(/^(Entrada|Conta)$/)).not.toBeOnTheScreen();
  });

  it("marks a fatura's payment with its card's bank color, and no other entry", async () => {
    const [purchase] = transactionsMockFixture.filter(({ id }) => id === "tx-12");
    const payment = {
      ...purchase,
      id: "tx-fatura",
      note: "Nubank",
      kind: "bill" as const,
      recurring_bill_id: "card-1",
    };
    const rent = { ...payment, id: "tx-rent", note: "Aluguel", recurring_bill_id: "bill-rent" };
    const card = { id: "card-1", name: "Nubank", closing_day: 8, due_day: 15, active: true };
    jest.spyOn(api, "GET").mockImplementation((path) => {
      if (path === "/api/categories") return ok([]);
      if (path === "/api/bills") return ok([card, { ...card, id: "bill-rent", name: "Aluguel", closing_day: null }]);
      return ok(path === "/api/transactions" ? [{ ...purchase, card_id: "card-1" }, payment, rent] : monthViewFixture);
    });
    await renderList();

    expect(await screen.findByText("N", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getAllByTestId("bank-mark-card", { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByText("Nubank")).toBeOnTheScreen();
  });

  it("pills each day header with that day's projected tier", async () => {
    const days = monthViewFixture.days.map((day) =>
      day.date === "2026-11-20" ? { ...day, projected_tier: "red" as const } : day,
    );
    mockApi({ month: { ...monthViewFixture, days } });
    await renderList();

    await waitFor(() => expect(within(screen.getAllByTestId("day-header")[0]).getByText("Crítico")).toBeOnTheScreen());
    expect(within(screen.getAllByTestId("day-header")[1]).getByText("Confortável")).toBeOnTheScreen();
  });

  it("shows only the filtered day and clears the filter with Tirar filtro", async () => {
    mockApi();
    const user = await renderList({ day: "2026-11-09" });

    expect(await screen.findByText("Netflix")).toBeOnTheScreen();
    expect(screen.getByText("Dia 9")).toBeOnTheScreen();
    expect(screen.queryByText("Pão de Açúcar")).not.toBeOnTheScreen();
    await user.press(screen.getByLabelText("Tirar filtro"));
    expect(router.replace).toHaveBeenCalledWith("/transactions");
  });

  it("says so when the filtered day has no entries", async () => {
    mockApi();
    await renderList({ day: "2026-11-04" });

    expect(await screen.findByText("Nada neste dia.")).toBeOnTheScreen();
    expect(screen.getByText("Dia 4")).toBeOnTheScreen();
  });

  it("filters by category and says so when it has none this month", async () => {
    const spy = mockApi({ transactions: [] });
    await renderList({ categoryId: "cat-Mercado" });

    expect(await screen.findByText("Nada nesta categoria em novembro.")).toBeOnTheScreen();
    expect(await screen.findByText("Mercado")).toBeOnTheScreen();
    expect(spy).toHaveBeenCalledWith("/api/transactions", {
      params: { query: { month: "2026-11", category_id: "cat-Mercado" } },
    });
  });

  it("offers Lançar agora on an empty month", async () => {
    mockApi({ transactions: [] });
    const user = await renderList();

    await user.press(await screen.findByText("Lançar agora"));
    expect(router.push).toHaveBeenCalledWith("/add-transaction");
  });

  it("shows a skeleton while loading", async () => {
    mockApi({ transactions: "pending" });
    await renderList();

    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true }).length).toBeGreaterThan(0);
  });

  it("retries after a failure", async () => {
    const spy: jest.SpyInstance = mockApi({ transactions: offline });
    const user = await renderList();

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
    await user.press(screen.getByText("Tentar de novo"));
    await waitFor(() =>
      expect(spy.mock.calls.filter(([path]) => path === "/api/transactions").length).toBeGreaterThan(1),
    );
  });
});
