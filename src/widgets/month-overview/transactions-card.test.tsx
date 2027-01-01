import { render, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";

import { monthViewFixture } from "@/entities/month/fixtures";
import {
  savingsCategoriesFixture,
  savingsEntriesFixture,
  transactionsMockFixture,
} from "@/entities/transaction/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { TransactionsCard } from "./transactions-card";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });
const offline = new TypeError("Network request failed");

type Replies = { month?: Schemas["MonthView"] | Error; transactions?: Schemas["Transaction"][] | Error };

const mockApi = ({ month = monthViewFixture, transactions = transactionsMockFixture }: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/categories") return ok(savingsCategoriesFixture);
    const reply = path === "/api/transactions" ? transactions : month;
    return reply instanceof Error ? Promise.reject(reply) : ok(reply);
  });

const renderCard = async () => {
  await render(<TransactionsCard month="2026-11" />, { wrapper: createWrapper() });
  return userEvent.setup();
};

const callsTo = (spy: jest.SpyInstance, path: string) => spy.mock.calls.filter(([called]) => called === path).length;

describe("TransactionsCard", () => {
  afterEach(() => jest.restoreAllMocks());

  it("lists the last 3 days up to today, each with its day label", async () => {
    mockApi();
    await renderCard();

    expect(await screen.findByText("Lançamentos")).toBeOnTheScreen();
    const labels = screen.getAllByRole("header").map((node) => node.props.children);
    expect(labels).toEqual(["Lançamentos", "Hoje, 10 nov", "Ontem, 9 nov", "sáb, 7 nov"]);
    expect(screen.getByText("Pão de Açúcar")).toBeOnTheScreen();
    expect(screen.getByText("Hortifruti")).toBeOnTheScreen();
    expect(screen.queryByText("Salário")).not.toBeOnTheScreen();
    expect(screen.queryByText("Luz (Enel)")).not.toBeOnTheScreen();
  });

  it("reads a resgate as money back and a deposit as Guardado, never Entrada or Conta", async () => {
    mockApi({ transactions: [savingsEntriesFixture.deposit, savingsEntriesFixture.withdrawal] });
    await renderCard();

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
    await renderCard();

    expect(await screen.findByText("N", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getAllByTestId("bank-mark-card", { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByText("Nubank")).toBeOnTheScreen();
  });

  it("pills each day with the projected tier of that day", async () => {
    const days = monthViewFixture.days.map((day) =>
      day.date === "2026-11-07" ? { ...day, projected_tier: "red" as const } : day,
    );
    mockApi({ month: { ...monthViewFixture, days } });
    await renderCard();

    await waitFor(() => expect(screen.getAllByTestId("day-header")).toHaveLength(3));
    const headers = screen.getAllByTestId("day-header");
    await waitFor(() => expect(within(headers[2]).getByText("Crítico")).toBeOnTheScreen());
    expect(within(headers[0]).queryByText("Crítico")).not.toBeOnTheScreen();
  });

  it("keeps the rows without pills when the month fails", async () => {
    mockApi({ month: offline });
    await renderCard();

    expect(await screen.findByText("Pão de Açúcar")).toBeOnTheScreen();
    expect(screen.queryByText("Confortável")).not.toBeOnTheScreen();
  });

  it("opens the whole month on Ver o mês inteiro", async () => {
    mockApi();
    const user = await renderCard();

    await user.press(await screen.findByRole("link", { name: "Ver o mês inteiro ›" }));
    expect(router.push).toHaveBeenCalledWith("/transactions");
  });

  it("invites the first entry on an empty month and opens Lançar", async () => {
    mockApi({ transactions: [] });
    const user = await renderCard();

    expect(await screen.findByText("Nenhum lançamento ainda")).toBeOnTheScreen();
    expect(screen.getByText("Lance o que entrou e o que saiu, e o Soldi projeta o fim do mês.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Lançar agora" }));
    expect(router.push).toHaveBeenCalledWith("/add-transaction");
  });

  it("retries only the transactions when they fail", async () => {
    const spy = mockApi({ transactions: offline });
    const user = await renderCard();

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    const monthCalls = callsTo(spy, "/api/months/{month}");
    const transactionCalls = callsTo(spy, "/api/transactions");
    await user.press(screen.getByRole("link", { name: "Tentar de novo" }));

    await waitFor(() => expect(callsTo(spy, "/api/transactions")).toBe(transactionCalls + 1));
    expect(callsTo(spy, "/api/months/{month}")).toBe(monthCalls);
  });

  it("shows a card-height skeleton while loading", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    await renderCard();
    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(1);
  });
});
