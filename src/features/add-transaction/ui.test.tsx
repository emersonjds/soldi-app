import { render, screen, userEvent, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { previousDay, todayISO } from "@/shared/lib/date";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import { AddTransactionSheet } from "./ui";

type PickerProps = { onChange: (event: { type: string }, picked?: Date) => void };

jest.mock("@react-native-community/datetimepicker", () => {
  const { Pressable, Text } = jest.requireActual<typeof import("react-native")>("react-native");
  const PickerMock = ({ onChange }: PickerProps) => (
    <>
      <Pressable accessibilityLabel="Confirmar data" onPress={() => onChange({ type: "set" }, new Date(2020, 0, 15))}>
        <Text>picker</Text>
      </Pressable>
      <Pressable accessibilityLabel="Cancelar data" onPress={() => onChange({ type: "dismissed" })}>
        <Text>cancel</Text>
      </Pressable>
    </>
  );
  return PickerMock;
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

const ok = (data: unknown) => ({ data, error: undefined, response: new Response() });

const mockGet = ({ monthPending = false } = {}) =>
  jest.spyOn(api, "GET").mockImplementation(((path: string) => {
    if (path === "/api/categories") return Promise.resolve(ok(categories));
    if (path === "/api/settings") return Promise.resolve(ok(settings));
    return monthPending ? new Promise(() => {}) : Promise.resolve(ok(month));
  }) as never);

const mockPostSuccess = () =>
  jest
    .spyOn(api, "POST")
    .mockResolvedValue({ data: transaction, error: undefined, response: new Response(null, { status: 201 }) });

const renderSheet = async () => {
  const queryClient = createTestQueryClient();
  const onClose = jest.fn();
  await render(<AddTransactionSheet onClose={onClose} />, { wrapper: createWrapper(queryClient) });
  await screen.findByText("Mercado");
  return { onClose, queryClient, user: userEvent.setup() };
};

const typeAmount = async (user: ReturnType<typeof userEvent.setup>, ...keys: string[]) => {
  for (const key of keys) await user.press(screen.getByText(key));
};

describe("AddTransactionSheet", () => {
  afterEach(() => jest.restoreAllMocks());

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

  it("keeps the sheet open with the problem detail when the API refuses", async () => {
    mockGet();
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { detail: "Data antes da abertura", status: 422, title: "Unprocessable", type: "urn:soldi:error:x" },
      response: new Response(null, { status: 422 }),
    });
    const { user, onClose } = await renderSheet();

    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByText("Salvar"));

    expect(await screen.findByText("Data antes da abertura")).toBeOnTheScreen();
    expect(screen.getByText(/R\$\s0,05/)).toBeOnTheScreen();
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
    await user.press(screen.getByLabelText("Confirmar data"));
    expect(await screen.findByText("15/01")).toBeOnTheScreen();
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
    jest.spyOn(api, "POST").mockReturnValue(new Promise(() => {}));
    const { user } = await renderSheet();

    await typeAmount(user, "5");
    await user.press(screen.getByText("Mercado"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(api.POST).toHaveBeenCalled());
    await user.press(screen.getByText("Salvar"));
    expect(api.POST).toHaveBeenCalledTimes(1);
  });

  it("closes on Fechar and on the overlay", async () => {
    mockGet();
    const { user, onClose } = await renderSheet();

    await user.press(screen.getByText("Fechar"));
    await user.press(screen.getByTestId("sheet-overlay"));

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
