import { onlineManager } from "@tanstack/react-query";
import { act, fireEvent, render, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";

import type { Bill, BillOfMonth } from "@/entities/bill/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import { CardList } from "./ui";

jest.mock("expo-router", () => ({ router: { push: jest.fn() }, useIsFocused: () => true }));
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

describe("CardList without the cards feature", () => {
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

  it("marks each card with its bank's color, hidden from screen readers", async () => {
    mockApi();
    await renderList();

    expect(await screen.findByText("Nubank")).toBeOnTheScreen();
    expect(screen.queryByTestId("bank-mark-card")).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("bank-mark-card", { includeHiddenElements: true })).toHaveLength(3);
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

describe("CardList with the cards feature", () => {
  const limited: Bill = { ...cardOf("Nubank", 3, 10), credit_limit: "5000.00" };
  const late = cardOf("Água", 8, 15);
  const sameDay = cardOf("Bradesco", 3, 10);

  const faturaOf = (total: string): Partial<Schemas["CardFatura"]> => ({ total, paid: "0.00", ahead: [] });

  type FeatureReplies = {
    bills?: Bill[] | Error;
    faturas?: Record<string, Partial<Schemas["CardFatura"]> | Promise<Partial<Schemas["CardFatura"]>> | Error>;
    settings?: ReturnType<typeof ok>;
    months?: Record<string, BillOfMonth[] | Error>;
  };

  /** `faturas` by `<card id> <month>`; the ones left out are empty. */
  const mockFeatureApi = ({
    bills = [limited],
    faturas = {},
    settings = ok({ opening_date: "2026-10-01" }),
    months = {},
  }: FeatureReplies = {}) =>
    jest.spyOn(api, "GET").mockImplementation((path, options) => {
      if (path === "/api/auth/me") return ok({ features: ["cards"] });
      if (path === "/api/settings") return settings;
      if (path === "/api/months/{month}") {
        const rows = months[(options as { params: { path: { month: string } } }).params.path.month] ?? [];
        return rows instanceof Error ? Promise.reject(rows) : ok(monthOf(rows));
      }
      let reply: unknown = bills;
      if (path === "/api/months/{month}/faturas/{card_id}") {
        const { month, card_id } = (options as { params: { path: { month: string; card_id: string } } }).params.path;
        reply = faturas[`${card_id} ${month}`] ?? faturaOf("0.00");
      }
      return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply).then(ok);
    });

  const waitingAndGathering = {
    "card-Nubank 2027-01": faturaOf("240.00"),
    "card-Nubank 2027-02": faturaOf("80.00"),
  };
  const networkError = new TypeError("Network request failed");

  const setToday = (year: number, month: number, day: number) =>
    jest.useFakeTimers({ now: new Date(year, month - 1, day, 12) });

  beforeEach(() => {
    setToday(2027, 1, 5);
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue("__Host-soldi_session=abc");
    jest.mocked(router.push).mockClear();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    useSelectedMonth.getState().reset();
    onlineManager.setOnline(true);
  });

  it("says when a gathering fatura leaves and until when purchases join, with no status", async () => {
    setToday(2026, 12, 20);
    mockFeatureApi({ faturas: { "card-Nubank 2027-01": faturaOf("240.00") } });
    await renderList();

    expect(await screen.findByText("Sai do saldo dia 10/01")).toBeOnTheScreen();
    expect(screen.getByText("R$ 240,00")).toBeOnTheScreen();
    expect(screen.getByText("Entram compras até 02/01")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Fatura /)).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Fecha dia/)).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Juntando/)).not.toBeOnTheScreen();
  });

  it("leads with the closed fatura waiting and reads the whole row aloud", async () => {
    mockFeatureApi({ faturas: waitingAndGathering });
    await renderList();

    expect(await screen.findByText("Sai do saldo dia 10/01 · fatura fechada")).toBeOnTheScreen();
    expect(screen.getByText("R$ 240,00")).toBeOnTheScreen();
    expect(screen.getByText("Juntando para 10/02: R$ 80,00")).toBeOnTheScreen();
    const row = screen.getByRole("button", {
      name: /^Nubank: R\$\s240,00, sai do saldo dia 10\/01, fatura fechada; juntando R\$\s80,00 para 10\/02\. Abrir fatura$/,
    });
    expect(row).toHaveProp("accessibilityHint", "Entram compras até 02/02");
  });

  it("draws each card in its bank's color with its network, and says the network after the name", async () => {
    const visa: Bill = { ...cardOf("Porto", 3, 10), network: "visa" };
    mockFeatureApi({ bills: [visa, late], faturas: { "card-Porto 2027-01": faturaOf("320.00") } });
    await renderList();

    const face = await screen.findByRole("button", {
      name: /^Porto, bandeira Visa: R\$\s320,00, sai do saldo dia 10\/01, fatura fechada; .*\. Abrir fatura$/,
    });
    expect(face).toHaveProp("className", expect.stringContaining("bg-bank-porto"));
    expect(within(face).getByText("Visa")).toBeOnTheScreen();
    expect(within(face).getByText("R$ 320,00")).toBeOnTheScreen();
    expect(within(face).queryByText("P")).not.toBeOnTheScreen();
    expect(within(face).getByText("P", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(within(face).queryByText(/^(Entram compras|Juntando|Limite)/)).not.toBeOnTheScreen();

    const unknown = screen.getByRole("button", { name: /^Água: .* Abrir fatura$/ });
    expect(unknown).toHaveProp("className", expect.stringContaining("bg-bank-neutral"));
    expect(screen.queryByText(/mastercard|elo|hipercard/i)).not.toBeOnTheScreen();
  });

  it("orders by the day the money leaves, then by name, whatever month Mês shows", async () => {
    mockFeatureApi({ bills: [late, limited, sameDay] });
    await renderList();
    await screen.findByText("Nubank");
    const names = () => screen.getAllByText(/^(Nubank|Água|Bradesco)$/).map((name) => name.props.children);
    await waitFor(() => expect(names()).toEqual(["Água", "Bradesco", "Nubank"]));

    await act(async () => useSelectedMonth.getState().setMonth("2026-11"));

    expect(names()).toEqual(["Água", "Bradesco", "Nubank"]);
    expect(screen.getAllByText("Sai do saldo dia 10/02")).toHaveLength(2);
  });

  it("shows a card without purchases at zero, and reads nothing from before the opening month", async () => {
    const get = mockFeatureApi({ settings: ok({ opening_date: "2027-02-01" }) });
    await renderList();

    expect(await screen.findByText("R$ 0,00")).toBeOnTheScreen();
    expect(screen.getByText("Sai do saldo dia 10/02")).toBeOnTheScreen();
    expect(get).not.toHaveBeenCalledWith("/api/months/{month}/faturas/{card_id}", {
      params: { path: { month: "2027-01", card_id: "card-Nubank" } },
    });
  });

  it.each([
    ["closing before it is due", limited, "2027-02-05", "2027-01-10", "2027-02-10", "10/02"],
    ["due in the month after it closes", cardOf("Nubank", 28, 5), "2026-12-28", "2026-12-05", "2027-01-04", "04/01"],
  ])("keeps an earlier fatura marked ahead, %s", async (_case, card, today, due_date, payment_date, day) => {
    jest.useFakeTimers({ now: new Date(`${today}T12:00:00`) });
    const marked = { due_date, payment_date, paid: true, amount: "240.00" };
    mockFeatureApi({ bills: [card], months: { [today.slice(0, 7)]: [rowOf(card, marked), rowOf(late, marked)] } });
    await renderList();

    expect(await screen.findByText(`Marcada para ${day} · fatura fechada`)).toBeOnTheScreen();
    expect(screen.getByText("R$ 240,00")).toBeOnTheScreen();
  });

  it("says nothing of a fatura out of the saldo due before the opening date", async () => {
    setToday(2027, 1, 20);
    mockFeatureApi({
      settings: ok({ opening_date: "2027-01-11" }),
      months: { "2027-01": [rowOf(limited, { due_date: "2027-01-10", skipped: true })] },
    });
    await renderList();

    expect(await screen.findByText("Sai do saldo dia 10/02")).toBeOnTheScreen();
    expect(screen.queryByText(/fora do saldo/)).not.toBeOnTheScreen();
  });

  it("keeps the other rows while a new card loads, which shows no amount yet", async () => {
    mockFeatureApi({ faturas: waitingAndGathering });
    const queryClient = createTestQueryClient();
    await render(<CardList />, { wrapper: createWrapper(queryClient) });
    await screen.findByText("R$ 240,00");

    const pending = Promise.withResolvers<Partial<Schemas["CardFatura"]>>();
    mockFeatureApi({
      bills: [limited, late],
      faturas: { ...waitingAndGathering, "card-Água 2027-01": pending.promise },
    });
    await act(() => queryClient.invalidateQueries({ queryKey: ["bills"] }));

    expect(await screen.findByRole("button", { name: /^Água: valor indisponível/ })).toBeOnTheScreen();
    expect(screen.getByText("R$ 240,00")).toBeOnTheScreen();
    expect(screen.queryByTestId("skeleton", { includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(screen.queryByText("Tentar de novo")).not.toBeOnTheScreen();

    await act(async () => pending.resolve(faturaOf("35.00")));
    expect(await screen.findByText("R$ 35,00")).toBeOnTheScreen();
  });

  it("invites the first card when there is none", async () => {
    mockFeatureApi({ bills: [rent] });
    const user = await renderList();

    expect(await screen.findByText("Cadastre seu cartão. Cada compra nele se junta numa fatura só.")).toBeOnTheScreen();
    expect(screen.getByText("Nenhum cartão ainda")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Novo cartão" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Adicionar cartão" }));

    expect(router.push).toHaveBeenCalledWith("/cards/new");
  });

  it("shows the limit only on the card that has one, and says nothing when a fatura passes it", async () => {
    mockFeatureApi({ bills: [limited, late], faturas: { "card-Nubank 2027-02": faturaOf("9000.00") } });
    await renderList();

    expect(await screen.findByText("R$ 9.000,00")).toBeOnTheScreen();
    expect(screen.getAllByText(/limite/i)).toHaveLength(1);
    expect(screen.getByText("Limite R$ 5.000,00")).toBeOnTheScreen();
  });

  it("shows the amount of a payment the fatura has not caught up with", async () => {
    const paidToday = rowOf(limited, {
      amount: "240.00",
      due_date: "2027-01-10",
      paid: true,
      payment_date: "2027-01-05",
      transaction_id: "tx-nubank",
    });
    mockFeatureApi({ faturas: waitingAndGathering, months: { "2027-01": [paidToday] } });
    await renderList();

    expect(await screen.findByText("Fatura de janeiro saiu dia 05/01: R$ 240,00")).toBeOnTheScreen();
  });

  it("moves to the new day while it stays open", async () => {
    setToday(2027, 2, 2);
    mockFeatureApi();
    await renderList();
    expect(await screen.findByText("Entram compras até 02/02")).toBeOnTheScreen();

    jest.setSystemTime(new Date(2027, 1, 3, 12));
    await act(() => jest.advanceTimersByTimeAsync(1000));

    expect(await screen.findByText("Entram compras até 02/03")).toBeOnTheScreen();
  });

  it("offers a retry when only the current month failed, and brings back the earlier fatura", async () => {
    setToday(2027, 1, 26);
    const card: Bill = cardOf("Nubank", 25, 10);
    const scheduled = rowOf(card, {
      amount: "50.00",
      due_date: "2027-01-10",
      paid: true,
      payment_date: "2027-01-30",
      transaction_id: "tx-nubank",
    });
    mockFeatureApi({ bills: [card], months: { "2027-01": networkError } });
    const user = await renderList();
    const retry = await screen.findByRole("button", { name: "Tentar de novo no Nubank" });

    mockFeatureApi({ bills: [card], months: { "2027-01": [scheduled] } });
    await user.press(retry);

    expect(await screen.findByText("R$ 50,00")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Tentar de novo no Nubank" })).not.toBeOnTheScreen();
  });

  it("opens the fatura that leads the row", async () => {
    mockFeatureApi({ faturas: waitingAndGathering });
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: /^Nubank: .*fatura fechada/ }));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/cards/[id]",
      params: { id: "card-Nubank", month: "2027-01" },
    });
  });

  it("starts a purchase on the card without opening its fatura", async () => {
    mockFeatureApi();
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Lançar compra no Nubank" }));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({ pathname: "/add-transaction", params: { cardId: "card-Nubank" } });
  });

  it("keeps the row of a fatura that failed and refetches only that card", async () => {
    const get = mockFeatureApi({
      bills: [limited, late],
      faturas: { "card-Nubank 2027-02": networkError, "card-Água 2027-01": networkError },
    });
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Tentar de novo no Água" }));
    expect(screen.getByText("Sai do saldo dia 10/02")).toBeOnTheScreen();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("valor indisponível").length).toBeGreaterThan(0);
    expect(screen.getByText("Limite R$ 5.000,00")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Lançar compra no Nubank" })).toBeOnTheScreen();

    get.mockClear();
    mockFeatureApi({ bills: [limited, late], faturas: { "card-Nubank 2027-02": faturaOf("80.00") } });
    await user.press(screen.getByRole("button", { name: "Tentar de novo no Nubank" }));

    expect(await screen.findByText("R$ 80,00")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Tentar de novo no Nubank" })).not.toBeOnTheScreen();
    expect(get).not.toHaveBeenCalledWith("/api/months/{month}/faturas/{card_id}", {
      params: { path: { month: "2027-01", card_id: "card-Água" } },
    });
  });

  it("shows two placeholders until the first totals arrive", async () => {
    const get = mockFeatureApi({ settings: new Promise<never>(() => undefined) });
    await renderList();

    await waitFor(() => expect(get).toHaveBeenCalledWith("/api/settings"));
    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(2);
    expect(screen.queryByText("Nubank")).not.toBeOnTheScreen();
  });

  it("offers a retry when the cards never loaded", async () => {
    mockFeatureApi({ bills: networkError });
    const user = await renderList();
    await screen.findByText("Sem internet");
    mockFeatureApi();

    await user.press(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByRole("button", { name: "Lançar compra no Nubank" })).toBeOnTheScreen();
  });

  it("keeps the rows when a refresh fails, and refetches everything they are made of", async () => {
    mockFeatureApi({ faturas: waitingAndGathering });
    await renderList();
    await screen.findByText("Juntando para 10/02: R$ 80,00");
    const get = jest.spyOn(api, "GET").mockRejectedValue(networkError);
    get.mockClear();

    await fireEvent(screen.getByTestId("card-list"), "refresh");

    for (const path of ["/api/bills", "/api/settings", "/api/months/{month}", "/api/months/{month}/faturas/{card_id}"])
      expect(get.mock.calls.flat()).toContain(path);
    expect(screen.getByText("Juntando para 10/02: R$ 80,00")).toBeOnTheScreen();
    expect(screen.queryByText("Tentar de novo")).not.toBeOnTheScreen();
  });

  it("says there is no internet when it opens offline with nothing saved", async () => {
    mockFeatureApi();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["session"], { features: ["cards"] });
    onlineManager.setOnline(false);

    await render(<CardList />, { wrapper: createWrapper(queryClient) });

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
  });
});
