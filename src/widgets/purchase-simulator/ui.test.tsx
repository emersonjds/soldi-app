import { render, screen, userEvent, waitFor } from "@testing-library/react-native";

import { forecastFixture } from "@/entities/forecast/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { PurchaseSimulator } from "./ui";

type PickerProps = {
  minimumDate?: Date;
  maximumDate?: Date;
  onChange: (event: { type: string }, picked?: Date) => void;
};

jest.mock("@react-native-community/datetimepicker", () => {
  const { Pressable, Text } = jest.requireActual<typeof import("react-native")>("react-native");
  const PickerMock = ({ minimumDate, maximumDate, onChange }: PickerProps) => (
    <Pressable
      accessibilityLabel={`Confirmar data ${minimumDate?.getDate()}/${maximumDate?.getMonth()}`}
      onPress={() => onChange({ type: "set" }, new Date(2027, 1, 20))}
    >
      <Text>picker</Text>
    </Pressable>
  );
  return { __esModule: true, default: PickerMock, DateTimePickerAndroid: { open: jest.fn() } };
});

const SETTINGS: Schemas["Settings"] = {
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

const DIP = forecastFixture("2026-12-05", "2026-12-05", "2027-11-30", [
  ["2026-12-05", "3000.00"],
  ["2027-02-15", "1120.00"],
  ["2027-02-25", "3000.00"],
]);

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const mockApi = (forecast: Schemas["Forecast"] | Error = DIP) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/settings") return ok(SETTINGS);
    return forecast instanceof Error ? Promise.reject(forecast) : ok(forecast);
  });

const renderSimulator = async () => {
  await render(<PurchaseSimulator />, { wrapper: createWrapper() });
  return userEvent.setup();
};

const typeAmount = async (user: ReturnType<typeof userEvent.setup>, ...keys: string[]) => {
  for (const key of keys) await user.press(screen.getByText(key));
};

const simular = () => screen.getByRole("button", { name: "Simular" });

describe("PurchaseSimulator", () => {
  afterEach(() => jest.restoreAllMocks());

  it("keeps Simular disabled until there is an amount, with no result before it", async () => {
    mockApi();
    const user = await renderSimulator();

    expect(screen.getByText("Simule uma compra. Nada é lançado.")).toBeOnTheScreen();
    expect(screen.getByText("Quanto custa?")).toBeOnTheScreen();
    expect(simular()).toBeDisabled();
    await typeAmount(user, "5");
    expect(simular()).toBeEnabled();
    expect(screen.queryByText("Cabe no orçamento: nenhum mês fica no vermelho.")).not.toBeOnTheScreen();
  });

  it("fits R$ 1.000,00 em 10× and writes nothing", async () => {
    mockApi();
    const post = jest.spyOn(api, "POST");
    const user = await renderSimulator();

    await typeAmount(user, "1", "0", "0", "0", "0", "0");
    await user.press(screen.getByText("Parcelado"));
    for (let tap = 0; tap < 8; tap += 1) await user.press(screen.getByLabelText("Mais uma parcela"));
    expect(screen.getByTestId("parcelas-count")).toHaveTextContent("10");
    expect(screen.getByText(/^10× R\$\s100,00$/)).toBeOnTheScreen();
    await user.press(simular());

    expect(await screen.findByText("Cabe no orçamento: nenhum mês fica no vermelho.")).toBeOnTheScreen();
    expect(screen.getByText("Sem a compra")).toBeOnTheScreen();
    expect(screen.getByText("Com a compra")).toBeOnTheScreen();
    expect(screen.getByText("fev")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("names the first red month for R$ 4.000,00 à vista and re-simulates live on every change", async () => {
    mockApi();
    const user = await renderSimulator();

    await typeAmount(user, "4", "0", "0", "0", "0", "0");
    await user.press(simular());
    expect(await screen.findByText(/Em Dezembro você fica no vermelho: -R\$\s1\.000,00/)).toBeOnTheScreen();
    expect(screen.getByTestId("chart-alert-icon", { includeHiddenElements: true })).toBeTruthy();

    await user.press(screen.getByLabelText("Alterar valor"));
    await user.press(screen.getByLabelText("Apagar"));
    expect(await screen.findByText("Cabe no orçamento: nenhum mês fica no vermelho.")).toBeOnTheScreen();
  });

  it("names a month already red without the purchase apart, never as a new red month", async () => {
    mockApi(
      forecastFixture("2026-12-05", "2026-12-05", "2027-11-30", [
        ["2026-12-05", "3000.00"],
        ["2027-02-15", "-100.00"],
        ["2027-02-25", "3000.00"],
      ]),
    );
    const user = await renderSimulator();

    await typeAmount(user, "3", "0", "0", "0");
    await user.press(screen.getByText("Parcelado"));
    await user.press(screen.getByLabelText("Mais uma parcela"));
    await user.press(simular());

    expect(await screen.findByText("Cabe no orçamento: nenhum mês fica no vermelho.")).toBeOnTheScreen();
    expect(
      screen.getByText(/^Fevereiro já estava no vermelho sem a compra; com ela, o menor saldo vai a -R\$\s130,00\.$/),
    ).toBeOnTheScreen();
  });

  it("shows the last parcela when the split leaves a remainder and clamps the stepper", async () => {
    mockApi();
    const user = await renderSimulator();

    await typeAmount(user, "1", "0", "0", "0", "0", "1");
    await user.press(screen.getByText("Parcelado"));
    await user.press(screen.getByLabelText("Menos uma parcela"));
    expect(screen.getByTestId("parcelas-count")).toHaveTextContent("2");
    for (let tap = 0; tap < 12; tap += 1) await user.press(screen.getByLabelText("Mais uma parcela"));
    expect(screen.getByTestId("parcelas-count")).toHaveTextContent("12");
    expect(screen.getByText(/^12× R\$\s83,33 \(última R\$\s83,38\)$/)).toBeOnTheScreen();

    await user.press(screen.getByText("À vista"));
    expect(screen.queryByTestId("parcelas-count")).not.toBeOnTheScreen();
  });

  it("dates the purchase on a picked day inside the forecast, without Ontem", async () => {
    mockApi();
    const user = await renderSimulator();

    await typeAmount(user, "4", "0", "0", "0", "0", "0");
    await user.press(simular());
    expect(await screen.findByText(/Em Dezembro/)).toBeOnTheScreen();
    expect(screen.queryByText("Ontem")).not.toBeOnTheScreen();

    await user.press(screen.getByText("Escolher data"));
    await user.press(screen.getByLabelText("Confirmar data 5/10"));
    expect(await screen.findByText("20/02")).toBeOnTheScreen();
    expect(await screen.findByText(/Em Fevereiro você fica no vermelho: -R\$\s2\.880,00/)).toBeOnTheScreen();
  });

  it("shows the standard error in the result area and retries", async () => {
    const spy = mockApi(new TypeError("Network request failed"));
    const user = await renderSimulator();

    await typeAmount(user, "5");
    await user.press(simular());
    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    const calls = spy.mock.calls.length;
    await user.press(screen.getByRole("link", { name: "Tentar de novo" }));
    await waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(calls));
  });

  it("says there is no projection yet when the forecast has no day", async () => {
    mockApi({ today: "2026-12-05", days: [] });
    const user = await renderSimulator();

    await typeAmount(user, "5");
    await user.press(simular());
    expect(await screen.findByText("Ainda sem projeção")).toBeOnTheScreen();
    expect(screen.getByText("A projeção começa na data do seu saldo inicial.")).toBeOnTheScreen();
  });

  it("shows a skeleton while the projection loads", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    const user = await renderSimulator();

    await typeAmount(user, "5");
    await user.press(simular());
    expect(screen.getByTestId("skeleton", { includeHiddenElements: true })).toBeTruthy();
  });
});
