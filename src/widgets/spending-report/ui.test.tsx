import { act, fireEvent, render, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";

import { useSelectedMonth } from "@/entities/month/selected-month";
import { categoryReportMockFixture } from "@/entities/report/fixtures";
import {
  savingsCategoriesFixture,
  savingsEntriesFixture,
  transactionsMockFixture,
} from "@/entities/transaction/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { measureSelectTrigger, SelectHost } from "@/shared/testing/select";

import { SpendingReport } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });
const offline = new TypeError("Network request failed");

const [housing, market, transport, energy, leisure, internet] = categoryReportMockFixture.spending;
const report: Schemas["CategoryReport"] = {
  ...categoryReportMockFixture,
  spending: [
    { ...housing, color: "cat-1", previous_amount: "2000.00", delta_pct: "13.0" },
    { ...market, color: "cat-2", previous_amount: "1043.00", delta_pct: "-6.0" },
    { ...transport, previous_amount: "312.04", delta_pct: "0.0" },
    { ...energy, previous_amount: "273.17", delta_pct: "4.0" },
    { ...leisure, previous_amount: "0.00", delta_pct: null },
    { ...internet, pct: "1.2", previous_amount: "10.00", delta_pct: null },
  ],
};

type Replies = { report?: Schemas["CategoryReport"] | Error; transactions?: Schemas["Transaction"][] | Error };

const mockApi = (replies: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path, init) => {
    if (path === "/api/transactions") {
      const rows = replies.transactions ?? transactionsMockFixture;
      if (rows instanceof Error) return Promise.reject(rows);
      const categoryId = (init as { params: { query: { category_id?: string } } }).params.query.category_id;
      return ok(categoryId ? rows.filter((row) => row.category.id === categoryId) : rows);
    }
    if (path === "/api/categories") return ok(savingsCategoriesFixture);
    if (path === "/api/settings") return ok({ opening_date: "2026-03-01" });
    const reply = replies.report ?? report;
    return reply instanceof Error ? Promise.reject(reply) : ok(reply);
  });

const renderReport = async () => {
  await render(
    <SelectHost>
      <SpendingReport />
    </SelectHost>,
    { wrapper: createWrapper() },
  );
  return userEvent.setup();
};

const legendRow = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name},`) });

describe("SpendingReport", () => {
  beforeEach(() => act(() => useSelectedMonth.setState({ month: "2026-11" })));
  afterEach(() => jest.restoreAllMocks());

  it("shows the month's total in the donut and one legend row per category with the server's share", async () => {
    mockApi();
    await renderReport();

    expect(await screen.findByText("Total de gastos")).toBeOnTheScreen();
    expect(screen.getByLabelText("4.256 reais e 50 centavos")).toBeOnTheScreen();
    expect(screen.getByText("Detalhamento")).toBeOnTheScreen();
    expect(screen.getByText("Toque para filtrar")).toBeOnTheScreen();
    const housingRow = legendRow("Aluguel & Condomínio");
    expect(within(housingRow).getByText("53,1% das saídas")).toBeOnTheScreen();
    expect(within(housingRow).getByText(/R\$\s2\.259,56/)).toBeOnTheScreen();
    expect(within(legendRow("Internet")).getByText("1,2% das saídas")).toBeOnTheScreen();
  });

  it("moves the shared month to the year picked beside the month name", async () => {
    measureSelectTrigger();
    mockApi();
    const user = await renderReport();

    await user.press(await screen.findByRole("combobox", { name: "Ano, 2026" }));
    await user.press(screen.getByRole("option", { name: "2027" }));

    expect(useSelectedMonth.getState().month).toBe("2027-01");
    expect(await screen.findByRole("combobox", { name: "Ano, 2027" })).toBeOnTheScreen();
  });

  it("chips each delta with arrow and number and reads it against last month", async () => {
    mockApi();
    await renderReport();

    await screen.findByText("Detalhamento");
    expect(within(legendRow("Aluguel & Condomínio")).getByText("▲ 13%")).toBeOnTheScreen();
    expect(within(legendRow("Mercado")).getByText("▼ 6%")).toBeOnTheScreen();
    expect(within(legendRow("Transporte")).getByText("= 0%")).toBeOnTheScreen();
    expect(within(legendRow("Lazer")).getByText("novo")).toBeOnTheScreen();
    expect(legendRow("Aluguel & Condomínio").props.accessibilityLabel).toMatch(
      /^Aluguel & Condomínio, R\$\s2\.259,56, 53,1% das saídas, 13% a mais que outubro$/,
    );
    expect(legendRow("Mercado").props.accessibilityLabel).toMatch(/6% a menos que outubro$/);
    expect(legendRow("Transporte").props.accessibilityLabel).toMatch(/igual a outubro$/);
    expect(legendRow("Lazer").props.accessibilityLabel).toMatch(/, novo$/);
    expect(legendRow("Internet").props.accessibilityLabel).toMatch(/1,2% das saídas$/);
  });

  it("draws categories under 2% as one Outras slice", async () => {
    mockApi();
    await renderReport();

    await screen.findByText("Detalhamento");
    expect(screen.getByTestId("slice-outras", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId(`slice-${internet.category_id}`, { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId(`slice-${housing.category_id}`, { includeHiddenElements: true })).toBeTruthy();
  });

  it("lists the latest spending, newest first, without income", async () => {
    mockApi();
    await renderReport();

    expect(await screen.findByText("Últimos gastos")).toBeOnTheScreen();
    await screen.findByText("Luz (Enel)");
    expect(screen.queryByText("Salário")).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("transaction-row")).toHaveLength(5);
    expect(screen.queryByText(/Ver todas as transações/)).not.toBeOnTheScreen();
  });

  it("leaves money put in a cofrinho out of the latest spending, as the total does", async () => {
    mockApi({ transactions: [{ ...savingsEntriesFixture.deposit, date: "2026-11-30" }, ...transactionsMockFixture] });
    await renderReport();

    await screen.findByText("Luz (Enel)");
    await waitFor(() => expect(screen.queryByText(/Viagem/)).not.toBeOnTheScreen());
    expect(screen.getAllByTestId("transaction-row")).toHaveLength(5);
  });

  it("filters the list by a tapped category, then the reset chip restores it", async () => {
    mockApi();
    const user = await renderReport();

    await screen.findByText("Detalhamento");
    await user.press(legendRow("Mercado"));
    expect(await screen.findByText("Lançamentos de Mercado")).toBeOnTheScreen();
    expect(legendRow("Mercado").props.accessibilityState).toEqual({ selected: true });
    const marketRows = transactionsMockFixture.filter((row) => row.category.id === market.category_id).length;
    expect(await screen.findByText(`${marketRows} lançamentos`)).toBeOnTheScreen();
    await waitFor(() => expect(screen.getAllByTestId("transaction-row")).toHaveLength(Math.min(marketRows, 5)));

    await user.press(screen.getByRole("button", { name: "Ver todas as categorias" }));
    expect(await screen.findByText("Últimos gastos")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Ver todas as categorias" })).not.toBeOnTheScreen();
  });

  it("clears the filter on a second tap and from a donut slice", async () => {
    mockApi();
    const user = await renderReport();

    await screen.findByText("Detalhamento");
    await fireEvent.press(screen.getByTestId(`slice-${market.category_id}`, { includeHiddenElements: true }));
    expect(await screen.findByText("Lançamentos de Mercado")).toBeOnTheScreen();
    await user.press(legendRow("Mercado"));
    expect(await screen.findByText("Últimos gastos")).toBeOnTheScreen();
  });

  it("opens Lançamentos filtered by the category and a lançamento in Editar", async () => {
    mockApi();
    const user = await renderReport();

    await screen.findByText("Detalhamento");
    await user.press(legendRow("Mercado"));
    await user.press(await screen.findByRole("link", { name: "Ver todas as transações de Mercado ›" }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/transactions",
      params: { categoryId: market.category_id },
    });
    await user.press((await screen.findAllByTestId("transaction-row"))[0]);
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-12", month: "2026-11" },
    });
  });

  it("clears the filter when the month changes", async () => {
    mockApi();
    const user = await renderReport();

    await screen.findByText("Detalhamento");
    await user.press(legendRow("Mercado"));
    await screen.findByText("Lançamentos de Mercado");
    await act(() => useSelectedMonth.setState({ month: "2026-10" }));
    expect(await screen.findByText("Últimos gastos")).toBeOnTheScreen();
  });

  it("shows the empty month with a call to Lançar", async () => {
    mockApi({ report: { ...report, spending: [] } });
    const user = await renderReport();

    expect(await screen.findByText("Nenhum gasto em novembro")).toBeOnTheScreen();
    expect(screen.getByText("Quando você lançar uma saída, ela aparece aqui por categoria.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Lançar gasto" }));
    expect(router.push).toHaveBeenCalledWith("/add-transaction");
  });

  it("shows the whole-screen error and retries", async () => {
    const spy = mockApi({ report: offline });
    const user = await renderReport();

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
    const calls = spy.mock.calls.length;
    await user.press(screen.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(calls));
  });

  it("retries the lançamentos inline when only they fail", async () => {
    const spy = mockApi({ transactions: offline });
    const user = await renderReport();

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    const calls = spy.mock.calls.length;
    await user.press(screen.getByRole("link", { name: "Tentar de novo" }));
    await waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(calls));
  });

  it("shows skeletons while loading", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    await renderReport();
    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true }).length).toBeGreaterThan(1);
  });

  it("refetches on pull to refresh", async () => {
    const spy = mockApi();
    await renderReport();

    await screen.findByText("Detalhamento");
    const calls = spy.mock.calls.length;
    const { refreshControl } = screen.getByTestId("spending-scroll").props;
    await act(() => refreshControl.props.onRefresh());
    expect(spy.mock.calls.length).toBeGreaterThan(calls);
  });
});
