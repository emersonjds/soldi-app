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
    expect(within(reservaCard).getByText(/^Meta R\$\s10\.000,00 · até out 2027$/)).toBeOnTheScreen();
    expect(within(reservaCard).getByText(/^R\$\s3\.200,00 de R\$\s10\.000,00 · 32%$/)).toBeOnTheScreen();
    expect(within(reservaCard).getByText(/^Faltam R\$\s6\.800,00 · R\$\s566,67\/mês até out 2027$/)).toBeOnTheScreen();
    expect(within(card("Viagem")).getByText(/^Faltam R\$\s3\.550,00$/)).toBeOnTheScreen();
  });

  it("marks a reached goal and stops counting what is missing", async () => {
    mockApi();
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    const notebookCard = await screen.findByTestId("cofrinho-Notebook");
    expect(within(notebookCard).getByText("Meta atingida")).toBeOnTheScreen();
    expect(within(notebookCard).queryByText(/Faltam/)).not.toBeOnTheScreen();
  });

  it("leaves Sem objetivo out when the API omits it at zero", async () => {
    mockApi();
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    await screen.findByText("Guardado");
    expect(screen.queryByText("Sem objetivo")).not.toBeOnTheScreen();
  });

  it("shows Sem objetivo when the API sends the money saved outside the cofrinhos", async () => {
    const livre = { ...reserva, category_id: "economia", name: "Economia", balance: "416.53", parent: true };
    mockApi({ cofrinhos: { ...cofrinhos, items: [...cofrinhos.items, livre] } });
    await render(<SavingsScreen />, { wrapper: createWrapper() });

    expect(await screen.findByText("Sem objetivo")).toBeOnTheScreen();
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
