import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";

import { cofrinhosMockFixture } from "@/entities/cofrinho/fixtures";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { savingsYearFixture } from "@/entities/report/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { SavingsScreen } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });
const offline = new TypeError("Network request failed");

const [reserva, viagem, notebook] = cofrinhosMockFixture.items;
const cofrinhos: Schemas["Cofrinhos"] = {
  ...cofrinhosMockFixture,
  items: [reserva, viagem, { ...notebook, target: "800.00", progress_pct: "100.0", done: true }],
};
const emptyYear = (year: number): Schemas["SavingsYear"] => ({
  ...savingsYearFixture(year),
  saved_total: "0.00",
  rate_pct: null,
  months: savingsYearFixture(year).months.map((month) => ({ ...month, deposited: "0.00", saved: "0.00" })),
});

type Replies = { cofrinhos?: Schemas["Cofrinhos"] | Error; year?: (year: number) => Schemas["SavingsYear"] | Error };

const mockApi = (replies: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path, init) => {
    if (path === "/api/reports/savings") {
      const year = Number((init as { params: { query: { year: string } } }).params.query.year);
      const reply = (replies.year ?? savingsYearFixture)(year);
      return reply instanceof Error ? Promise.reject(reply) : ok(reply);
    }
    const reply = replies.cofrinhos ?? cofrinhos;
    return reply instanceof Error ? Promise.reject(reply) : ok(reply);
  });

const card = (name: string) => screen.getByTestId(`cofrinho-${name}`);

describe("SavingsScreen › Cofrinhos", () => {
  beforeEach(() => act(() => useSelectedMonth.setState({ month: "2026-11" })));
  afterEach(() => jest.clearAllMocks());
  afterAll(() => jest.restoreAllMocks());

  it("shows the total saved and one card per cofrinho with the server's progress", async () => {
    mockApi();
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    expect(await screen.findByText("Guardado")).toBeOnTheScreen();
    expect(screen.getByLabelText("5.450 reais")).toBeOnTheScreen();
    expect(screen.getByText("em 3 cofrinhos")).toBeOnTheScreen();
    const reservaCard = card("Reserva de emergência");
    expect(within(reservaCard).getByText("Até out 2027")).toBeOnTheScreen();
    expect(within(reservaCard).getByText(/^R\$\s3\.200,00 de R\$\s10\.000,00 · 32%$/)).toBeOnTheScreen();
    expect(within(reservaCard).getByText(/^Faltam R\$\s6\.800,00 · R\$\s566,67\/mês$/)).toBeOnTheScreen();
    expect(within(card("Viagem")).getByText(/^Faltam R\$\s3\.550,00$/)).toBeOnTheScreen();
  });

  it("marks a reached goal and stops counting what is missing", async () => {
    mockApi();
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    const notebookCard = await screen.findByTestId("cofrinho-Notebook");
    expect(within(notebookCard).getByText("Meta batida")).toBeOnTheScreen();
    expect(within(notebookCard).queryByText(/Faltam/)).not.toBeOnTheScreen();
  });

  it("leaves Reserva Livre out when the API omits it at zero", async () => {
    mockApi();
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    await screen.findByText("Guardado");
    expect(screen.queryByText("Reserva Livre")).not.toBeOnTheScreen();
  });

  it("shows Reserva Livre, without Movimentos, when the API sends the money saved outside the cofrinhos", async () => {
    const livre = { ...reserva, category_id: "economia", name: "Sem objetivo", balance: "416.53", parent: true };
    mockApi({ cofrinhos: { ...cofrinhos, items: [...cofrinhos.items, livre] } });
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    expect(await screen.findByText("Reserva Livre")).toBeOnTheScreen();
    expect(screen.queryByText("Sem objetivo")).not.toBeOnTheScreen();
    expect(screen.getAllByText("Movimentos")).toHaveLength(3);
    expect(within(card("Sem objetivo")).queryByText("Movimentos")).not.toBeOnTheScreen();
    expect(screen.getByText("Guardado fora dos cofrinhos")).toBeOnTheScreen();
    expect(screen.getByText("em 3 cofrinhos")).toBeOnTheScreen();
  });

  it("opens Guardar and Resgatar for the cofrinho, and Resgatar stays off when it holds nothing", async () => {
    mockApi({ cofrinhos: { ...cofrinhos, items: [reserva, { ...viagem, balance: "0.00" }] } });
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    await fireEvent.press(await screen.findByRole("button", { name: "Guardar em Reserva de emergência" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/cofrinhos/[id]/save", params: { id: reserva.category_id } });
    await fireEvent.press(screen.getByRole("button", { name: "Resgatar de Reserva de emergência" }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/cofrinhos/[id]/withdraw",
      params: { id: reserva.category_id },
    });
    expect(screen.getByRole("button", { name: "Resgatar de Viagem" })).toBeDisabled();
  });

  it("says since when an overdue goal is late, in place of its deadline and pace", async () => {
    const late = { ...reserva, balance: "9700.00", deadline: "2026-10-31", overdue: true, monthly_suggestion: null };
    mockApi({ cofrinhos: { ...cofrinhos, items: [late] } });
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    expect(await screen.findByText(/^Faltam R\$\s300,00 · Prazo vencido em out 2026$/)).toBeOnTheScreen();
    expect(screen.queryByText(/^Até/)).not.toBeOnTheScreen();
  });

  it("says a past deadline is over even without a target, which the server never marks overdue", async () => {
    const late = { ...reserva, target: null, progress_pct: null, deadline: "2025-10-31", monthly_suggestion: null };
    mockApi({ cofrinhos: { ...cofrinhos, items: [late] } });
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    expect(await screen.findByText("Prazo vencido em out 2025")).toBeOnTheScreen();
    expect(screen.queryByText(/^Até/)).not.toBeOnTheScreen();
  });

  it.each<[string, Partial<Schemas["NextContribution"]>]>([
    ["todo dia 05", { every: "month", day: 5, date: "2026-12-05" }],
    ["todo domingo", { every: "week", date: "2026-11-15" }],
    ["toda segunda", { every: "week", date: "2026-11-16" }],
    ["toda terça", { every: "week", date: "2026-11-17" }],
    ["toda quarta", { every: "week", date: "2026-11-11" }],
    ["toda quinta", { every: "week", date: "2026-11-12" }],
    ["toda sexta", { every: "week", date: "2026-11-13" }],
    ["todo sábado", { every: "week", date: "2026-11-14" }],
    ["todo ano em 05/03", { every: "year", day: 5, date: "2027-03-05" }],
    ["todo dia", { every: "day", date: "2026-11-11" }],
  ])("announces the scheduled deposit as %s, without its end", async (cadence, contribution) => {
    const next = { amount: "200.00", day: 1, every: "month", date: "2026-12-01", until: "2027-12-01" } as const;
    mockApi({ cofrinhos: { ...cofrinhos, items: [{ ...viagem, next_contribution: { ...next, ...contribution } }] } });
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    const line = await screen.findByText(/^Aporte automático/);
    expect(line).toHaveTextContent(new RegExp(`^Aporte automático: R\\$\\s200,00 ${cadence}$`));
  });

  it("has no Aporte automático without a scheduled deposit", async () => {
    mockApi({ cofrinhos: { ...cofrinhos, items: [{ ...viagem, next_contribution: null }] } });
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    await screen.findByText("Viagem");
    expect(screen.queryByText(/Aporte automático/)).not.toBeOnTheScreen();
  });

  it("opens the cofrinho's history from Movimentos, a 44 pt target", async () => {
    mockApi();
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    const link = await screen.findByRole("link", { name: "Movimentos de Viagem" });
    expect(link).toHaveProp("hitSlop", 12);
    await fireEvent.press(link);
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/cofrinhos/[id]/movements",
      params: { id: viagem.category_id },
    });
  });

  it("opens the create sheet from the footer button", async () => {
    mockApi();
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    await fireEvent.press(await screen.findByRole("button", { name: "Criar cofrinho" }));
    expect(router.push).toHaveBeenCalledWith("/cofrinhos/new");
  });

  it("shows the empty state with no cofrinho and opens the create sheet from it", async () => {
    mockApi({ cofrinhos: { total_saved: "0.00", saved_this_month: "0.00", items: [] } });
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    expect(await screen.findByText("Nenhum cofrinho ainda")).toBeOnTheScreen();
    expect(screen.getByText("Separe dinheiro para um objetivo e veja quanto falta.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Criar cofrinho" }));
    expect(router.push).toHaveBeenCalledWith("/cofrinhos/new");
  });

  it("shows the offline copy when the cofrinhos cannot load, and retries", async () => {
    const getSpy = mockApi({ cofrinhos: offline });
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
    getSpy.mockRestore();
    mockApi();
    await fireEvent.press(screen.getByText("Tentar de novo"));
    expect(await screen.findByText("Guardado")).toBeOnTheScreen();
  });

  it("refetches the cofrinhos on pull-to-refresh and keeps the content", async () => {
    const get = mockApi();
    await render(<SavingsScreen />, { wrapper: createWrapper() });
    await screen.findByText("Guardado");
    get.mockClear();

    await act(() => screen.getByTestId("savings-scroll").props.refreshControl.props.onRefresh());

    await waitFor(() => expect(get).toHaveBeenCalledWith("/api/cofrinhos", expect.anything()));
    expect(screen.getByText("Guardado")).toBeOnTheScreen();
  });
});

describe("SavingsScreen › Meu ano", () => {
  afterEach(() => jest.clearAllMocks());
  afterAll(() => jest.restoreAllMocks());

  const openYear = async (replies: Replies = {}) => {
    mockApi(replies);
    await render(<SavingsScreen />, { wrapper: createWrapper() });
    await fireEvent.press(screen.getByText("Meu ano"));
  };

  it("shows the year's total, the bands legend and the months up to now, newest first", async () => {
    await openYear();

    expect(await screen.findByText("Guardado em 2026")).toBeOnTheScreen();
    expect(screen.getByLabelText("5.116 reais e 13 centavos")).toBeOnTheScreen();
    expect(screen.getByText("8,5% das entradas do ano")).toBeOnTheScreen();
    expect(screen.getByText("Quanto da entrada foi guardado")).toBeOnTheScreen();
    for (const band of ["menos de 5%", "5% a 15%", "mais de 15%"]) expect(screen.getByText(band)).toBeOnTheScreen();
    const names = screen.getAllByTestId("savings-month-name").map((node) => node.props.children);
    expect(names[0]).toBe("Novembro");
    expect(names.at(-1)).toBe("Janeiro");
    expect(names).not.toContain("Dezembro");
    const november = screen.getByTestId("savings-month-2026-11");
    expect(within(november).getByText("Atual")).toBeOnTheScreen();
    expect(within(november).getByText(/^Entradas: R\$\s6\.500,00$/)).toBeOnTheScreen();
    expect(within(november).getByText("11,9%")).toBeOnTheScreen();
    expect(within(screen.getByTestId("savings-month-2026-06")).getByText("16,0%")).toBeOnTheScreen();
  });

  it("keeps the next year off on the current year and walks back to an empty year", async () => {
    await openYear({ year: (year) => (year === 2026 ? savingsYearFixture(year) : emptyYear(year)) });

    expect(await screen.findByLabelText("Próximo ano, indisponível")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("Ano anterior"));

    expect(await screen.findByText("Nada guardado em 2025")).toBeOnTheScreen();
    expect(screen.getByText("Quando você guardar em um cofrinho, o mês aparece aqui.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Próximo ano"));
    expect(await screen.findByText("Guardado em 2026")).toBeOnTheScreen();
  });

  it("shows the offline copy when the year cannot load", async () => {
    await openYear({ year: () => offline });

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
  });

  it("refetches the year on pull-to-refresh and keeps the content", async () => {
    const get = mockApi();
    await render(<SavingsScreen />, { wrapper: createWrapper() });
    await fireEvent.press(screen.getByText("Meu ano"));
    await screen.findByText("Guardado em 2026");
    get.mockClear();

    await act(() => screen.getByTestId("savings-scroll").props.refreshControl.props.onRefresh());

    await waitFor(() => expect(get).toHaveBeenCalledWith("/api/reports/savings", expect.anything()));
    expect(screen.getByText("Guardado em 2026")).toBeOnTheScreen();
  });
});
