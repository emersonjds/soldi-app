import { act, fireEvent, render, screen, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";

import type { Bill, BillOfMonth } from "@/entities/bill/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { api, type Schemas } from "@/shared/api/client";
import { addMonths, todayISO } from "@/shared/lib/date";
import { createWrapper } from "@/shared/testing/providers";
import { setPending } from "@/shared/ui/undo-toast";

import { BillList } from "./ui";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const currentMonth = todayISO().slice(0, 7);

const category = (name: string, icon: string): Schemas["Category"] => ({
  id: `id-${name}`,
  name,
  kind: "bill",
  color: "cat-3",
  icon,
  is_card_group: false,
  is_savings: false,
});

const categories = [category("Moradia", "home"), category("Internet", "wifi"), category("Saúde", "dumbbell")];

const bill = (name: string, extra: Partial<Bill> = {}): Bill => ({
  id: `bill-${name}`,
  category_id: "id-Moradia",
  name,
  amount: "100.00",
  due_day: 5,
  active: true,
  variable: false,
  ...extra,
});

const rent = bill("Aluguel", { amount: "1500.00", due_day: 5 });
const internet = bill("Internet", { category_id: "id-Internet", due_day: 10, variable: true, amount: "120.00" });
const gym = bill("Academia", { category_id: "id-Saúde", due_day: 1, active: false, amount: "99.90" });
const streaming = bill("Streaming", { category_id: "id-unknown", due_day: 20, amount: null });

const rowOf = (owner: Bill, extra: Partial<BillOfMonth> = {}): BillOfMonth => ({
  bill_id: owner.id,
  name: owner.name,
  icon: "home",
  color: "cat-3",
  amount: owner.amount ?? "0.00",
  due_date: `${currentMonth}-${String(owner.due_day).padStart(2, "0")}`,
  paid: false,
  overdue: false,
  lands_on: null,
  is_card: false,
  variable: owner.variable,
  adjusted: false,
  skipped: false,
  ...extra,
});

const monthOf = (rows: BillOfMonth[]): Schemas["MonthView"] => ({
  month: currentMonth,
  balance_today: "0.00",
  balance_today_tier: "green",
  projected_balance: "0.00",
  projected_tier: "green",
  bills_of_month: rows,
  days: [],
  savings: { saved: "0.00" },
  totals: { income: "0.00", performance: "0.00", saved: "0.00", spent: "0.00" },
});

const thisMonth = monthOf([
  rowOf(rent),
  rowOf(internet),
  rowOf(gym),
  rowOf(streaming, { due_date: `${addMonths(currentMonth, -1)}-20` }),
]);

type Replies = { bills?: Bill[] | Error; month?: Schemas["MonthView"] | Error };

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const mockApi = ({ bills = [rent, internet, gym, streaming], month = thisMonth }: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/categories") return ok(categories);
    const reply = path === "/api/bills" ? bills : month;
    return reply instanceof Error ? Promise.reject(reply) : ok(reply);
  });

const renderList = async () => {
  await render(<BillList />, { wrapper: createWrapper() });
  return userEvent.setup();
};

const offline = new TypeError("Network request failed");

describe("BillList", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    useSelectedMonth.getState().reset();
  });

  it("shows the bills of the month selected on Mês", async () => {
    const nextMonth = addMonths(currentMonth, 1);
    useSelectedMonth.getState().setMonth(nextMonth);
    const nextMonthRow = rowOf(rent, { due_date: `${nextMonth}-05` });
    mockApi({ bills: [rent], month: { ...monthOf([nextMonthRow]), month: nextMonth } });
    await renderList();

    expect(await screen.findByRole("button", { name: "Pagar Aluguel" })).toBeOnTheScreen();
  });

  it("lists active bills by due day, paused last, each with this month's pill", async () => {
    mockApi();
    await renderList();

    await screen.findByText("Aluguel");
    const order = screen.getAllByLabelText(/^Editar /).map((row) => row.props.accessibilityLabel);
    expect(order).toEqual(["Editar Aluguel", "Editar Internet", "Editar Streaming", "Editar Academia"]);
    expect(await screen.findByRole("button", { name: "Pagar Aluguel" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pagar Academia" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Pagar Streaming" })).not.toBeOnTheScreen();
    expect(screen.getByText("Pausada")).toBeOnTheScreen();
    expect(screen.getByText("Dia 5 · entra sozinha")).toBeOnTheScreen();
    expect(screen.getByText("Dia 20")).toBeOnTheScreen();
    expect(screen.getByText("Dia 10 · entra sozinha · valor variável")).toBeOnTheScreen();
    expect(screen.getByText(/^≈ R\$\s120,00$/)).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s1\.500,00$/)).toBeOnTheScreen();
    expect(
      within(screen.getByLabelText("Editar Streaming")).getByTestId("category-dot", { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByLabelText("Editar Internet")).getByTestId("category-glyph", { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  });

  it("shows the paid amount without the estimate mark once a variable bill is paid", async () => {
    mockApi({ bills: [internet], month: monthOf([rowOf(internet, { paid: true, amount: "133.40" })]) });
    await renderList();

    // The row and the summary's paid total.
    expect(await screen.findAllByText(/^R\$\s133,40$/)).toHaveLength(2);
    expect(screen.queryByText(/^≈/)).not.toBeOnTheScreen();
  });

  it("shows a spinner while the bills load", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    await renderList();

    expect(screen.getByLabelText("Carregando contas")).toBeOnTheScreen();
  });

  it("offers a retry when the bills fail to load", async () => {
    const get = mockApi({ bills: offline });
    const user = await renderList();

    expect(await screen.findByText("Não foi possível carregar as contas.")).toBeOnTheScreen();
    get.mockRestore();
    mockApi();
    await user.press(screen.getByText("Tentar de novo"));

    expect(await screen.findByText("Aluguel")).toBeOnTheScreen();
  });

  it("invites the first bill when there is none", async () => {
    mockApi({ bills: [] });
    const user = await renderList();

    expect(await screen.findByText("Nenhuma conta fixa ainda")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Nova conta fixa" }));

    expect(router.push).toHaveBeenCalledWith("/bills/new");
  });

  it("keeps the rows without pills when the month fails, with a retry", async () => {
    const get = mockApi({ month: offline });
    const user = await renderList();

    expect(await screen.findByText("Não foi possível carregar os pagamentos do mês.")).toBeOnTheScreen();
    expect(screen.getByText("Aluguel")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Pagar Aluguel" })).not.toBeOnTheScreen();
    get.mockRestore();
    mockApi();
    await user.press(screen.getByText("Tentar de novo"));

    expect(await screen.findByRole("button", { name: "Pagar Aluguel" })).toBeOnTheScreen();
  });

  it("opens the edit sheet route of the pressed row", async () => {
    mockApi();
    const user = await renderList();

    await user.press(await screen.findByLabelText("Editar Aluguel"));

    expect(router.push).toHaveBeenCalledWith({ pathname: "/bills/[id]/edit", params: { id: "bill-Aluguel" } });
  });

  it("opens the new bill sheet route from the header button", async () => {
    mockApi();
    const user = await renderList();

    await screen.findByText("Aluguel");
    await user.press(screen.getByRole("button", { name: "Nova conta fixa" }));

    expect(router.push).toHaveBeenCalledWith("/bills/new");
  });

  it("asks a variable bill's amount on the pay sheet route", async () => {
    mockApi();
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Pagar Internet" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: "bill-Internet", month: currentMonth },
    });
  });

  it("sums the month's rows in cents: paid of total, the share paid and what is left, skipped rows out", async () => {
    useSelectedMonth.getState().setMonth("2099-01");
    mockApi({
      month: monthOf([
        rowOf(rent, { due_date: "2099-01-05", paid: true }),
        rowOf(internet, { due_date: "2099-01-10", amount: "0.10" }),
        rowOf(streaming, { due_date: "2099-01-20", amount: "0.20" }),
        rowOf(gym, { due_date: "2099-01-01", skipped: true }),
      ]),
    });
    await renderList();

    expect(await screen.findByText(/^pagas de R\$\s1\.500,30$/)).toBeOnTheScreen();
    expect(screen.getByLabelText("1.500 reais")).toBeOnTheScreen();
    expect(screen.getByText("Pago (99%)")).toBeOnTheScreen();
    expect(screen.getByText(/^Falta R\$\s0,30$/)).toBeOnTheScreen();
    expect(screen.getByText("Próximo vencimento: Internet, dia 10")).toBeOnTheScreen();
  });

  it("opens the payment of a settled row and the pay sheet of a removed one from their amounts", async () => {
    useSelectedMonth.getState().setMonth("2020-01");
    const payment = { paid: true, payment_date: "2020-01-05", transaction_id: "tx-rent" };
    mockApi({
      bills: [rent, internet],
      month: monthOf([
        rowOf(rent, { due_date: "2020-01-05", ...payment }),
        rowOf(internet, { due_date: "2020-01-10", skipped: true }),
      ]),
    });
    const user = await renderList();

    expect(await screen.findByText("Pago dia 5")).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s120,00$/)).toHaveProp("className", expect.stringContaining("line-through"));
    await user.press(screen.getByRole("button", { name: /ajustar valor pago de Aluguel$/ }));
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-rent", month: "2020-01" },
    });
    await user.press(screen.getByRole("button", { name: "Abrir Internet de janeiro" }));
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: internet.id, month: "2020-01" },
    });
  });

  it("reads a paid conta as removed while its payment's delete waits, and as paid again on Desfazer", async () => {
    const settled = rowOf(rent, {
      paid: true,
      payment_date: `${addMonths(currentMonth, 1)}-02`,
      transaction_id: "tx-rent",
    });
    mockApi({ bills: [rent, internet], month: monthOf([settled, rowOf(internet)]) });
    await renderList();
    expect(await screen.findByText(/^pagas de R\$\s1\.620,00$/)).toBeOnTheScreen();

    await act(() => setPending(["tx-rent"], true));

    expect(screen.getByRole("button", { name: "Editar Aluguel" })).toBeOnTheScreen();
    expect(screen.getByText(/^Fora do saldo de /)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Editar /, value: { text: /^Fora do saldo de / } })).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s1\.500,00$/)).toHaveProp("className", expect.stringContaining("line-through"));
    expect(screen.getByText(/^pagas de R\$\s120,00$/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^(Pago|Pagar|Desfazer pagamento).*Aluguel/ })).not.toBeOnTheScreen();

    await act(() => setPending(["tx-rent"], false));

    expect(screen.queryByText(/^Fora do saldo/)).not.toBeOnTheScreen();
    expect(screen.getByText(/^pagas de R\$\s1\.620,00$/)).toBeOnTheScreen();
  });

  it("leaves a payment dated ahead in Falta, captioned with its date", async () => {
    useSelectedMonth.getState().setMonth("2099-01");
    const laptop = bill("Notebook", { installments: 10, last_month: "2099-08-01" });
    const scheduled = { due_date: "2099-01-05", paid: true, payment_date: "2099-01-04" };
    mockApi({
      bills: [rent, internet, laptop],
      month: monthOf([
        rowOf(rent, scheduled),
        rowOf(internet, { due_date: "2099-01-10", paid: true, payment_date: "2026-01-02" }),
        rowOf(laptop, { ...scheduled, installment: 3, installments: 10 }),
      ]),
    });
    await renderList();

    expect(await screen.findByText("Marcada para 04/01")).toBeOnTheScreen();
    expect(screen.getByText("Paga em 02/01/2026 · valor variável")).toBeOnTheScreen();
    expect(screen.getByText("Parcela 3 de 10 · até ago 2099 · Marcada para 04/01")).toBeOnTheScreen();
    expect(screen.getByText("Pago (7%)")).toBeOnTheScreen();
    expect(screen.getByText(/^Falta R\$\s1\.600,00$/)).toBeOnTheScreen();
    expect(screen.queryByText(/^Próximo vencimento/)).not.toBeOnTheScreen();
  });

  it("leaves out the next due line when nothing is owed", async () => {
    mockApi({
      bills: [rent, internet],
      month: monthOf([rowOf(rent, { paid: true, amount: "1.00" }), rowOf(internet, { amount: "7.00", skipped: true })]),
    });
    await renderList();

    expect(await screen.findByText("Pago (100%)")).toBeOnTheScreen();
    expect(screen.queryByText(/^Próximo vencimento/)).not.toBeOnTheScreen();
  });

  it("rounds 12.5% down to the even 12%", async () => {
    mockApi({
      bills: [rent, internet],
      month: monthOf([rowOf(rent, { paid: true, amount: "1.00" }), rowOf(internet, { amount: "7.00" })]),
    });
    await renderList();

    expect(await screen.findByText("Pago (12%)")).toBeOnTheScreen();
    expect(screen.getByText(/^Falta R\$\s7,00$/)).toBeOnTheScreen();
  });

  it("reads 1% once anything is paid", async () => {
    mockApi({
      bills: [rent, internet],
      month: monthOf([rowOf(rent, { paid: true, amount: "0.01" }), rowOf(internet, { amount: "999.99" })]),
    });
    await renderList();

    expect(await screen.findByText("Pago (1%)")).toBeOnTheScreen();
  });

  it("leaves out the next due line on a past month", async () => {
    const lastMonth = addMonths(currentMonth, -1);
    useSelectedMonth.getState().setMonth(lastMonth);
    const pastRow = rowOf(rent, { due_date: `${lastMonth}-05` });
    mockApi({ bills: [rent], month: { ...monthOf([pastRow]), month: lastMonth } });
    await renderList();

    expect(await screen.findByText("Pago (0%)")).toBeOnTheScreen();
    expect(screen.queryByText(/^Próximo vencimento/)).not.toBeOnTheScreen();
  });

  it("shows no summary when the month has no rows", async () => {
    mockApi({ month: monthOf([]) });
    await renderList();

    await screen.findByText("Aluguel");
    expect(screen.queryByText(/^pagas de/)).not.toBeOnTheScreen();
  });

  it("filters the list by Ativas and Pausadas", async () => {
    mockApi();
    const user = await renderList();

    await screen.findByText("Aluguel");
    await user.press(screen.getByRole("button", { name: "Pausadas" }));
    expect(screen.getByText("Academia")).toBeOnTheScreen();
    expect(screen.queryByText("Aluguel")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Ativas" }));
    expect(screen.getByText("Aluguel")).toBeOnTheScreen();
    expect(screen.queryByText("Academia")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Todas" }));
    expect(screen.getByText("Academia")).toBeOnTheScreen();
  });

  it("says so when no bill is paused", async () => {
    mockApi({ bills: [rent] });
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Pausadas" }));
    expect(within(screen.getByRole("alert")).getByText("Nenhuma conta pausada.")).toBeOnTheScreen();
  });

  it("says so when no bill is active", async () => {
    mockApi({ bills: [gym] });
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Ativas" }));
    expect(screen.getByText("Nenhuma conta ativa.")).toBeOnTheScreen();
  });

  it("captions a parcelada with its parcela and end month, the last one too", async () => {
    const laptop = bill("Notebook", { installments: 10, last_month: "2027-03-01" });
    const phone = bill("Celular", { installments: 4, last_month: "2026-12-01", due_day: 7 });
    mockApi({
      bills: [laptop, phone],
      month: monthOf([
        rowOf(laptop, { installment: 3, installments: 10 }),
        rowOf(phone, { installment: 4, installments: 4 }),
      ]),
    });
    await renderList();

    expect(await screen.findByText(/^Parcela 3 de 10 · até mar 2027 · Dia 5/)).toBeOnTheScreen();
    expect(screen.getByText(/^Parcela 4 de 4 · até dez 2026 · Dia 7/)).toBeOnTheScreen();
  });

  it("refetches bills and month on pull to refresh", async () => {
    const get = mockApi();
    await renderList();
    await screen.findByRole("button", { name: "Pagar Aluguel" });
    get.mockClear();

    await fireEvent(screen.getByTestId("bill-list"), "refresh");

    expect(get).toHaveBeenCalledWith("/api/bills", expect.anything());
    expect(get).toHaveBeenCalledWith("/api/months/{month}", expect.anything());
  });
});
