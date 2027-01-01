import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { act, fireEvent, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { Platform, ScrollView } from "react-native";

import { api, type Schemas } from "@/shared/api/client";
import { previousDay, todayISO } from "@/shared/lib/date";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { AddTransactionSheet } from "./ui";

type PickerProps = { display?: string; onChange: (event: { type: string }, picked?: Date) => void };

jest.mock("@react-native-community/datetimepicker", () => {
  const { Pressable, Text } = jest.requireActual<typeof import("react-native")>("react-native");
  const PickerMock = ({ display, onChange }: PickerProps) => (
    <>
      <Pressable
        testID={`picker-${display}`}
        accessibilityLabel="Confirmar data"
        onPress={() => onChange({ type: "set" }, new Date(2020, 0, 15))}
      >
        <Text>picker</Text>
      </Pressable>
      <Pressable accessibilityLabel="Cancelar data" onPress={() => onChange({ type: "dismissed" })}>
        <Text>cancel</Text>
      </Pressable>
    </>
  );
  return {
    __esModule: true,
    default: PickerMock,
    DateTimePickerAndroid: {
      open: jest.fn(({ onChange }: PickerProps) => onChange({ type: "set" }, new Date(2020, 0, 15))),
    },
  };
});

const TODAY = todayISO();
const YESTERDAY = previousDay(TODAY);

const category = (
  name: string,
  kind: Schemas["CategoryKind"],
  extra: Partial<Schemas["Category"]> = {},
): Schemas["Category"] => ({
  id: `id-${name}`,
  name,
  kind,
  color: "cat-3",
  icon: "shopping-cart",
  is_card_group: false,
  is_savings: false,
  ...extra,
});

const categories = [
  category("Mercado", "daily"),
  category("Salário", "income"),
  category("Aluguel", "bill"),
  category("Feira", "daily", { parent_id: "id-Mercado" }),
  category("Nubank", "daily", { is_card_group: true }),
  category("Reserva", "daily", { is_savings: true }),
];

const settings: Schemas["Settings"] = {
  currency: "BRL",
  daily_estimate: null,
  daily_estimate_on: false,
  opening_balance: "0.00",
  opening_date: "2020-01-01",
  savings_target_pct: null,
  tier_red: "-500.00",
  tier_zero: "0.00",
  tier_yellow: "1000.00",
  tier_green: "2000.00",
};

const day = (date: string, projectedBalance: string) => ({ date, projected_balance: projectedBalance });

const month = { days: [day(TODAY, "1000.00"), day(YESTERDAY, "100.00")] };

const transaction: Schemas["Transaction"] = {
  id: "tx-1",
  amount: "184.31",
  category: categories[0],
  date: TODAY,
  kind: "daily",
};

const ok = <Data,>(data: Data) => Promise.resolve({ data, error: undefined, response: new Response() });

const roxinho: Schemas["Bill"] = {
  id: "card-roxinho",
  category_id: "id-Nubank",
  name: "Roxinho",
  due_day: 10,
  closing_day: 3,
  active: true,
  variable: true,
};

const mockGet = ({
  monthPending = false,
  categoryList = categories,
  categoriesFail = false,
  bills = [] as Schemas["Bill"][],
} = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/categories")
      return categoriesFail ? Promise.reject(new TypeError("Network request failed")) : ok(categoryList);
    if (path === "/api/settings") return ok(settings);
    if (path === "/api/bills") return ok(bills);
    return monthPending ? new Promise(() => undefined) : ok(month);
  });

const mockPostSuccess = () =>
  jest
    .spyOn(api, "POST")
    .mockResolvedValue({ data: transaction, error: undefined, response: new Response(null, { status: 201 }) });

const renderSheet = async (readyText = "Mercado", initialCardId?: string) => {
  const queryClient = createTestQueryClient();
  const onClose = jest.fn();
  const onConvert = jest.fn();
  await render(<AddTransactionSheet initialCardId={initialCardId} onClose={onClose} onConvert={onConvert} />, {
    wrapper: createWrapper(queryClient),
  });
  await screen.findByText(readyText);
  return { onClose, onConvert, queryClient, user: userEvent.setup() };
};

const typeAmount = async (user: ReturnType<typeof userEvent.setup>, ...keys: string[]) => {
  for (const key of keys) await user.press(screen.getByText(key));
};

describe("AddTransactionSheet", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    useToastStore.setState({ toast: null });
  });

  it("orders amount, categories and date, with the keypad and Salvar pinned under them", async () => {
    mockGet();
    await renderSheet();

    // The pinned footer comes first in the tree and shows last: its column runs bottom to top.
    const landmarks = screen.getAllByText(/^(R\$|Categoria|Hoje|1|Salvar)$/, { includeHiddenElements: true });
    expect(landmarks.map((node) => node.props.children)).toEqual(["1", "Salvar", "R$", "Categoria", "Hoje"]);
  });

  it("shows only top-level everyday categories of the selected kind", async () => {
    mockGet();
    const { user } = await renderSheet();

    for (const hidden of ["Salário", "Aluguel", "Feira", "Nubank", "Reserva"]) {
      expect(screen.queryByText(hidden)).not.toBeOnTheScreen();
    }

    await user.press(screen.getByText("Entrada"));
    expect(screen.getByText("Salário")).toBeOnTheScreen();
    expect(screen.queryByText("Mercado")).not.toBeOnTheScreen();
  });

  it("asks for an amount and a category once Salvar is pressed", async () => {
    mockGet();
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    expect(screen.queryByText("Informe um valor")).not.toBeOnTheScreen();
    await user.press(screen.getByText("Salvar"));

    expect(await screen.findByText("Informe um valor")).toBeOnTheScreen();
    expect(screen.getByText("Escolha uma categoria")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("drops the chosen category when the kind no longer matches", async () => {
    mockGet();
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByText("Conta"));
    await user.press(screen.getByText("Salvar"));

    expect(await screen.findByText("Escolha uma categoria")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("posts the entry, refreshes the month and closes", async () => {
    mockGet();
    const post = mockPostSuccess();
    const { user, onClose, queryClient } = await renderSheet();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");

    await typeAmount(user, "1", "8", "4", "3", "1");
    await user.press(screen.getByText("Mercado"));
    await user.type(screen.getByPlaceholderText("Observação"), "feira");
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { amount: "184.31", category_id: "id-Mercado", kind: "daily", date: TODAY, note: "feira" },
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["month"] });
  });

  it("keeps the sheet open with fixed copy for the broken rule, never the server's text", async () => {
    mockGet();
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: {
        detail: "The date is before the opening date.",
        status: 422,
        title: "Rule broken",
        type: "urn:soldi:error:before-opening-date",
      },
      response: new Response(null, { status: 422 }),
    });
    const { user, onClose } = await renderSheet();

    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByText("Salvar"));

    expect(await screen.findByText("A data é anterior à abertura da conta.")).toBeOnTheScreen();
    expect(screen.queryByText(/before the opening/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText(/R\$\s0,05/)).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("previews the day's balance and tier for spending and income", async () => {
    mockGet();
    const { user } = await renderSheet();
    const dayLabel = `${TODAY.slice(8, 10)}/${TODAY.slice(5, 7)}`;

    expect(screen.queryByText(/Saldo em/)).not.toBeOnTheScreen();
    await typeAmount(user, "5", "0", "0", "00");

    expect(await screen.findByText(new RegExp(`Saldo em ${dayLabel} fica R\\$\\s500,00`))).toBeOnTheScreen();
    expect(screen.getByText("Apertado")).toBeOnTheScreen();

    await user.press(screen.getByText("Entrada"));
    expect(await screen.findByText(/fica R\$\s1\.500,00/)).toBeOnTheScreen();
    expect(screen.getByText("Confortável")).toBeOnTheScreen();
  });

  it("posts a Diário spend on a card and leaves the day's balance to the fatura", async () => {
    mockGet({ bills: [roxinho] });
    const post = mockPostSuccess();
    const { user, onClose } = await renderSheet();
    const dayLabel = `${TODAY.slice(8, 10)}/${TODAY.slice(5, 7)}`;

    await typeAmount(user, "5", "0", "0", "00");
    await user.press(screen.getByText("Mercado"));
    await user.press(await screen.findByText("Roxinho"));

    expect(await screen.findByText(new RegExp(`Saldo em ${dayLabel} fica R\\$\\s1\\.000,00`))).toBeOnTheScreen();
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: {
        amount: "500.00",
        category_id: "id-Mercado",
        kind: "daily",
        date: TODAY,
        note: null,
        card_id: "card-roxinho",
      },
    });
  });

  it("opens on the card it was asked for and saves the spend there", async () => {
    mockGet({ bills: [roxinho] });
    const post = mockPostSuccess();
    const { user, onClose } = await renderSheet("Mercado", "card-roxinho");

    expect(await screen.findByRole("radio", { name: "Roxinho" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Diário" })).toBeChecked();
    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: expect.objectContaining({ kind: "daily", date: TODAY, card_id: "card-roxinho" }),
    });
  });

  it.each([
    ["no card", undefined],
    ["an unknown card", "card-gone"],
  ])("stays on Saldo when asked for %s", async (_case, initialCardId) => {
    mockGet({ bills: [roxinho] });
    const post = mockPostSuccess();
    const { user, onClose } = await renderSheet("Mercado", initialCardId);

    expect(await screen.findByRole("radio", { name: "Saldo" })).toBeChecked();
    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { amount: "0.05", category_id: "id-Mercado", kind: "daily", date: TODAY, note: null },
    });
  });

  it("says what a purchase did to a fatura already settled", async () => {
    const settled = { ...month, bills_of_month: [], total: "520.00", paid: "520.00" };
    const get = mockGet({ bills: [roxinho] });
    jest.spyOn(api, "POST").mockResolvedValue({
      data: { ...transaction, card_id: "card-roxinho" },
      error: undefined,
      response: new Response(null, { status: 201 }),
    });
    const { user, onClose } = await renderSheet();
    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(await screen.findByText("Roxinho"));
    get.mockImplementation((path) => ok(path === "/api/bills" ? [roxinho] : settled));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() =>
      expect(useToastStore.getState().toast?.message).toMatch(/^Fatura de .+ passou para R\$\s520,00$/),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes at once and keeps quiet about a fatura that does not answer", async () => {
    const get = mockGet({ bills: [roxinho] });
    jest.spyOn(api, "POST").mockResolvedValue({
      data: { ...transaction, card_id: "card-roxinho" },
      error: undefined,
      response: new Response(null, { status: 201 }),
    });
    const { user, onClose } = await renderSheet("Mercado", "card-roxinho");
    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    get.mockImplementation(() => new Promise(() => undefined));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(useToastStore.getState().toast).toBeNull();
    await waitFor(() => expect(useToastStore.getState().toast?.message).toBe("Anotado no Roxinho."), {
      timeout: 3_000,
    });
    expect(screen.queryByText("Não foi possível salvar. Tente de novo.")).not.toBeOnTheScreen();
  });

  it("keeps the toast of parcelas on a card, with no fatura read", async () => {
    const get = mockGet({ bills: [roxinho] });
    jest.spyOn(api, "POST").mockResolvedValue({
      data: { ...transaction, card_id: "card-roxinho" },
      error: undefined,
      response: new Response(null, { status: 201 }),
    });
    const { user, onClose } = await renderSheet("Mercado", "card-roxinho");
    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByTestId("switch-Parcelar"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(useToastStore.getState().toast?.message).toBe("2 lançamentos criados");
    expect(get).not.toHaveBeenCalledWith("/api/months/{month}/faturas/{card_id}", expect.anything());
  });

  it("leaves the card unpicked when the list comes back with more than the new one", async () => {
    mockGet();
    jest.spyOn(router, "navigate").mockImplementation(() => undefined);
    const { user, queryClient } = await renderSheet();
    await user.press(await screen.findByRole("link", { name: "Pagou no cartão? Cadastrar cartão" }));

    mockGet({ bills: [roxinho, { ...roxinho, id: "b-other", name: "Inter" }] });
    await act(() => queryClient.invalidateQueries({ queryKey: ["bills"] }));

    expect(await screen.findByRole("radio", { name: "Inter" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Roxinho" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Saldo" })).toBeChecked();
  });

  it("does not leave for the new card while the purchase is being saved", async () => {
    mockGet();
    const navigate = jest.spyOn(router, "navigate").mockImplementation(() => undefined);
    jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderSheet();
    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    const link = await screen.findByRole("link", { name: "Pagou no cartão? Cadastrar cartão" });

    void user.press(screen.getByText("Salvar"));
    await waitFor(() => expect(api.POST).toHaveBeenCalled());
    await user.press(link);

    expect(navigate).not.toHaveBeenCalled();
  });

  it("registers a first card from the draft, which stays, and comes back with it selected", async () => {
    mockGet();
    const navigate = jest.spyOn(router, "navigate").mockImplementation(() => undefined);
    const post = mockPostSuccess();
    const { user, onClose, queryClient } = await renderSheet();
    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));

    await user.press(await screen.findByRole("link", { name: "Pagou no cartão? Cadastrar cartão" }));
    expect(navigate).toHaveBeenCalledWith({ pathname: "/cards/new", params: { from: "add" } });
    mockGet({ bills: [roxinho] });
    await act(() => queryClient.invalidateQueries({ queryKey: ["bills"] }));

    expect(await screen.findByRole("radio", { name: "Roxinho" })).toBeChecked();
    await user.press(screen.getByText("Salvar"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: expect.objectContaining({ amount: "0.05", category_id: "id-Mercado", card_id: "card-roxinho" }),
    });
  });

  it("stays on Saldo when no card was registered after all", async () => {
    mockGet();
    jest.spyOn(router, "navigate").mockImplementation(() => undefined);
    const post = mockPostSuccess();
    const { user, onClose } = await renderSheet();
    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(await screen.findByRole("link", { name: "Pagou no cartão? Cadastrar cartão" }));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { amount: "0.05", category_id: "id-Mercado", kind: "daily", date: TODAY, note: null },
    });
  });

  it("offers Pagar com on Diário only and drops the card on another kind", async () => {
    mockGet({ bills: [roxinho] });
    const post = mockPostSuccess();
    const { user, onClose } = await renderSheet();

    await user.press(await screen.findByText("Roxinho"));
    await user.press(screen.getByText("Conta"));
    expect(screen.queryByText("Pagar com")).not.toBeOnTheScreen();

    await typeAmount(user, "5");
    await user.press(screen.getByText("Aluguel"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { amount: "0.05", category_id: "id-Aluguel", kind: "bill", date: TODAY, note: null },
    });
  });

  it("posts a subcategory picked under Ver todas", async () => {
    mockGet();
    const post = mockPostSuccess();
    const { user, onClose } = await renderSheet();

    await typeAmount(user, "5");
    await user.press(screen.getByRole("link", { name: "Ver todas" }));
    await user.press(screen.getByRole("button", { name: "Feira" }));
    expect(screen.getByText("Mercado › Feira")).toBeOnTheScreen();
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: expect.objectContaining({ category_id: "id-Feira" }),
    });
  });

  it("hides the preview while the month is loading", async () => {
    mockGet({ monthPending: true });
    const { user } = await renderSheet();

    await typeAmount(user, "5");

    expect(screen.queryByText(/Saldo em/)).not.toBeOnTheScreen();
  });

  it("dates the entry yesterday or on a picked day", async () => {
    mockGet();
    const post = mockPostSuccess();
    const { user } = await renderSheet();

    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByText("Ontem"));
    expect(await screen.findByText(/fica R\$\s99,95/)).toBeOnTheScreen();
    await user.press(screen.getByText("Hoje"));
    expect(await screen.findByText(/fica R\$\s999,95/)).toBeOnTheScreen();

    await user.press(screen.getByText("Escolher data"));
    await user.press(screen.getByLabelText("Cancelar data"));
    expect(screen.getByText("Escolher data")).toBeOnTheScreen();

    await user.press(screen.getByText("Escolher data"));
    expect(screen.getByTestId("picker-inline")).toBeOnTheScreen();
    await user.press(screen.getByLabelText("Confirmar data"));
    expect(await screen.findByText("15/01")).toBeOnTheScreen();
    expect(screen.queryByTestId("picker-inline")).not.toBeOnTheScreen();
    expect(screen.queryByText(/Saldo em/)).not.toBeOnTheScreen();

    await user.press(screen.getByText("Salvar"));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/transactions", {
        body: expect.objectContaining({ date: "2020-01-15" }),
      }),
    );
  });

  it("disables Salvar while saving", async () => {
    mockGet();
    jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderSheet();

    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(api.POST).toHaveBeenCalled());
    await user.press(screen.getByText("Salvar"));
    expect(api.POST).toHaveBeenCalledTimes(1);
  });

  it("closes on Fechar", async () => {
    mockGet();
    const { user, onClose } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Fechar" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("opens the native Android date dialog instead of rendering a picker", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    mockGet();
    const { user } = await renderSheet();

    await user.press(screen.getByText("Escolher data"));

    expect(DateTimePickerAndroid.open).toHaveBeenCalledWith(expect.objectContaining({ mode: "date" }));
    expect(await screen.findByText("15/01")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Confirmar data")).not.toBeOnTheScreen();
  });

  it("offers a retry when the categories fail to load", async () => {
    mockGet({ categoriesFail: true });
    const { user } = await renderSheet("Não foi possível carregar as categorias.");

    mockGet();
    await user.press(screen.getByText("Tentar de novo"));

    expect(await screen.findByText("Mercado")).toBeOnTheScreen();
    expect(screen.queryByText("Não foi possível carregar as categorias.")).not.toBeOnTheScreen();
  });

  it("says when the selected kind has no categories yet", async () => {
    mockGet({ categoryList: [category("Salário", "income")] });
    const { user } = await renderSheet("Nenhuma categoria de Diário ainda.");

    await user.press(screen.getByText("Conta"));
    expect(screen.getByText("Nenhuma categoria de Conta ainda.")).toBeOnTheScreen();
    await user.press(screen.getByText("Entrada"));
    expect(screen.queryByText(/Nenhuma categoria/)).not.toBeOnTheScreen();
  });

  it("repeats with a frequency and a count, and says where the series ends", async () => {
    mockGet();
    const post = mockPostSuccess();
    const { user, onClose } = await renderSheet();

    expect(screen.queryByText("Mensal")).not.toBeOnTheScreen();
    await typeAmount(user, "3", "9", "9", "0");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByLabelText("Repetir"));
    for (const chip of ["Mensal", "Semanal", "Anual", "Diária", "2x", "3x", "6x", "12x", "Outro"]) {
      expect(screen.getByText(chip)).toBeOnTheScreen();
    }
    await user.press(screen.getByText("Semanal"));
    await user.press(screen.getByText("12x"));
    expect(screen.getByText(/^12× R\$\s39,90 · até \d{1,2} \w{3} \d{4}$/)).toBeOnTheScreen();
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: {
        amount: "39.90",
        category_id: "id-Mercado",
        kind: "daily",
        date: TODAY,
        note: null,
        repeat_months: 12,
        repeat_every: "week",
      },
    });
  });

  it("keeps Repetir and Parcelar exclusive and previews the first parcel of the total", async () => {
    mockGet();
    const post = mockPostSuccess();
    const { user, onClose } = await renderSheet();

    await typeAmount(user, "1", "0", "00", "0");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByLabelText("Repetir"));
    await user.press(screen.getByLabelText("Parcelar"));
    expect(screen.queryByText("Mensal")).not.toBeOnTheScreen();
    await user.press(screen.getByText("3x"));

    expect(screen.getByText(/^3× R\$\s33,33 \(última R\$\s33,34\)$/)).toBeOnTheScreen();
    expect(screen.getByText(/fica R\$\s966,67/)).toBeOnTheScreen();
    await user.press(screen.getByLabelText("Repetir"));
    expect(screen.getByText("Mensal")).toBeOnTheScreen();
    expect(screen.queryByText(/última/)).not.toBeOnTheScreen();
    await user.press(screen.getByLabelText("Parcelar"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { amount: "100.00", category_id: "id-Mercado", kind: "daily", date: TODAY, note: null, installments: 3 },
    });
  });

  it("scrolls Repetir's options into view above the pinned keypad once, when it turns on", async () => {
    mockGet();
    // react-native's jest preset mocks every ScrollView instance method as one shared jest.fn.
    const scrollToEnd = jest.mocked(ScrollView.prototype.scrollToEnd);
    scrollToEnd.mockClear();
    const { user } = await renderSheet();
    const scroll = screen.getByTestId("lancar-scroll");

    await fireEvent(scroll, "contentSizeChange", 390, 900);
    expect(scrollToEnd).not.toHaveBeenCalled();
    await user.press(screen.getByLabelText("Repetir"));
    await fireEvent(scroll, "contentSizeChange", 390, 1000);
    await fireEvent(scroll, "contentSizeChange", 390, 1100);

    expect(scrollToEnd).toHaveBeenCalledTimes(1);
  });

  it("counts past the chips on the stepper under Outro, within 2 to 60", async () => {
    mockGet();
    const { user } = await renderSheet();

    await user.press(screen.getByLabelText("Repetir"));
    expect(screen.queryByLabelText("Mais um")).not.toBeOnTheScreen();
    await user.press(screen.getByText("Outro"));
    await user.press(screen.getByLabelText("Mais um"));
    await user.press(screen.getByLabelText("Mais um"));
    expect(screen.getByTestId("series-count")).toHaveTextContent("4");
    expect(screen.getByText(/^4× /)).toBeOnTheScreen();
    for (let press = 0; press < 3; press += 1) await user.press(screen.getByLabelText("Menos um"));
    expect(screen.getByTestId("series-count")).toHaveTextContent("2");
    await user.press(screen.getByText("6x"));
    expect(screen.queryByTestId("series-count")).not.toBeOnTheScreen();
  });

  it("offers Parcelar off Entrada only and drops it on a switch to Entrada", async () => {
    mockGet();
    const post = mockPostSuccess();
    const { user, onClose } = await renderSheet();

    await user.press(screen.getByLabelText("Parcelar"));
    await user.press(screen.getByText("Entrada"));
    expect(screen.queryByLabelText("Parcelar")).not.toBeOnTheScreen();
    await typeAmount(user, "5");
    await user.press(screen.getByText("Salário"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { amount: "0.05", category_id: "id-Salário", kind: "income", date: TODAY, note: null },
    });
  });

  it("turns a Conta into a conta fixa with its amount and category", async () => {
    mockGet();
    const { user, onConvert } = await renderSheet();

    expect(screen.queryByLabelText("Transformar em conta fixa")).not.toBeOnTheScreen();
    await user.press(screen.getByText("Conta"));
    await typeAmount(user, "3", "9", "9", "0");
    await user.press(screen.getByText("Aluguel"));
    expect(screen.getByText("Prefere uma conta fixa?")).toBeOnTheScreen();
    await user.press(screen.getByLabelText("Transformar em conta fixa"));

    expect(onConvert).toHaveBeenCalledWith({ amount: "39.90", categoryId: "id-Aluguel" });
  });
});
