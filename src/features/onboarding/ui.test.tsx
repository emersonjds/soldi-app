import { PortalHost } from "@rn-primitives/portal";
import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { BackHandler, type MeasureOnSuccessCallback, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { OnboardingFlow } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const category = (name: string, extra: Partial<Schemas["Category"]> = {}): Schemas["Category"] => ({
  id: `id-${name}`,
  name,
  kind: "bill",
  color: "cat-3",
  icon: "house",
  is_card_group: false,
  is_savings: false,
  ...extra,
});

const categories = [
  category("Cartão", { is_card_group: true }),
  category("Economia", { is_savings: true }),
  category("Saúde"),
  category("Casa"),
  category("Aluguel", { parent_id: "id-Casa" }),
  category("Assinaturas"),
  category("Mercado", { kind: "daily" }),
];

const user: Schemas["User"] = {
  id: "7f1c2b8e-0000-4000-8000-000000000001",
  email: "ana@example.com",
  name: "Ana",
  email_verified: true,
  onboarded: true,
  tour_seen: false,
  admin: false,
  features: [],
};

const SAVE_FAILED = "Não foi possível concluir. Tente de novo.";

const mockCategories = () =>
  jest.spyOn(api, "GET").mockResolvedValue({ data: categories, error: undefined, response: new Response() });

const answerOnboarding = (status = 200) =>
  jest
    .spyOn(api, "POST")
    .mockResolvedValue(
      status === 200
        ? { data: user, error: undefined, response: new Response(null, { status }) }
        : { data: undefined, error: { detail: "Boom" }, response: new Response(null, { status }) },
    );

const renderFlow = async () => {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <OnboardingFlow />
      <PortalHost />
    </SafeAreaProvider>,
    { wrapper: createWrapper() },
  );
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
};

const typeKeys = async (session: ReturnType<typeof userEvent.setup>, ...keys: string[]) => {
  for (const key of keys) await session.press(screen.getByText(key));
};

describe("OnboardingFlow", () => {
  // 02:00 UTC is still the 4th in São Paulo.
  beforeEach(() => jest.useFakeTimers({ now: new Date("2026-12-05T02:00:00Z"), advanceTimers: true }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("asks today's balance first, with no way back, and sends it as a decimal string dated São Paulo today", async () => {
    mockCategories();
    const post = answerOnboarding();
    const session = await renderFlow();

    expect(screen.getByText("Quanto você tem hoje?")).toBeOnTheScreen();
    expect(screen.getByLabelText("Passo 1 de 3")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Voltar" })).not.toBeOnTheScreen();
    await typeKeys(session, "1", "8", "4", "2", "1", "0");
    expect(screen.getByLabelText("R$ 1.842,10")).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    expect(screen.getByText("Suas contas fixas")).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Pular por agora" }));

    expect(screen.getByText("Tudo pronto!")).toBeOnTheScreen();
    expect(screen.getByText("R$ 1.842,10")).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    expect(post).toHaveBeenCalledWith("/api/onboarding", {
      body: { opening_balance: "1842.10", opening_date: "2026-12-04", bills: [] },
    });
  });

  it("takes a negative balance through the −/+ key", async () => {
    mockCategories();
    const post = answerOnboarding();
    const session = await renderFlow();

    await typeKeys(session, "5", "0", "0", "0");
    await session.press(screen.getByRole("button", { name: "Inverter sinal" }));
    expect(screen.getByLabelText("-R$ 50,00")).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Continuar" }));
    await session.press(screen.getByRole("button", { name: "Pular por agora" }));
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    expect(post).toHaveBeenCalledWith("/api/onboarding", {
      body: expect.objectContaining({ opening_balance: "-50.00" }),
    });
  });

  it("adds suggested and custom bills, each in a bill category, and asks for what is missing", async () => {
    mockCategories();
    const post = answerOnboarding();
    const session = await renderFlow();
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    await session.press(screen.getByRole("button", { name: "Aluguel" }));
    await session.press(screen.getByRole("button", { name: "Celular" }));
    await session.press(screen.getByRole("button", { name: "Luz" }));
    await session.press(screen.getByRole("button", { name: "Remover Luz" }));
    await session.press(screen.getByRole("button", { name: "Adicionar outra" }));
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    expect(screen.getByText("Informe o nome")).toBeOnTheScreen();
    expect(screen.getAllByText("Informe um valor")).toHaveLength(3);
    expect(screen.getAllByText("Escolha um dia de 1 a 31")).toHaveLength(3);
    expect(screen.queryByText("Tudo pronto!")).not.toBeOnTheScreen();

    const [rent, phone, other] = screen.getAllByLabelText("Valor");
    const [rentDay, phoneDay, otherDay] = screen.getAllByLabelText("Dia do vencimento");
    await session.type(rent, "180000");
    expect(screen.getByDisplayValue("R$ 1.800,00")).toBeOnTheScreen();
    await session.type(rentDay, "5");
    await session.type(phone, "4990");
    await session.type(phoneDay, "10");
    await session.type(screen.getByLabelText("Nome da conta"), "Escola");
    await session.type(other, "90000");
    await session.type(otherDay, "15");
    await session.press(screen.getByRole("button", { name: "Continuar" }));
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    expect(post).toHaveBeenCalledWith("/api/onboarding", {
      body: {
        opening_balance: "0.00",
        opening_date: "2026-12-04",
        bills: [
          { name: "Aluguel", amount: "1800.00", due_day: 5, category_id: "id-Aluguel" },
          { name: "Celular", amount: "49.90", due_day: 10, category_id: "id-Assinaturas" },
          { name: "Escola", amount: "900.00", due_day: 15, category_id: "id-Casa" },
        ],
      },
    });
  });

  it("preselects each bill's category and sends the one the user picks instead", async () => {
    // The jest preset's View never measures; the select opens only once its trigger has a position.
    const hostView: { measure: (callback: MeasureOnSuccessCallback) => void } = View.prototype;
    jest.spyOn(hostView, "measure").mockImplementation((callback) => callback(0, 0, 320, 44, 20, 400));
    mockCategories();
    const post = answerOnboarding();
    const session = await renderFlow();
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    await session.press(screen.getByRole("button", { name: "Celular" }));
    await session.press(screen.getByRole("button", { name: "Academia" }));
    await session.press(screen.getByRole("button", { name: "Adicionar outra" }));
    await session.type(screen.getByLabelText("Nome da conta"), "  saude ");
    const [phoneCategory, gymCategory, otherCategory] = screen.getAllByLabelText(/^Categoria/);
    expect(phoneCategory).toHaveTextContent("Assinaturas");
    expect(gymCategory).toHaveTextContent("Saúde");
    expect(otherCategory).toHaveTextContent("Saúde");

    await session.press(phoneCategory);
    await session.press(await screen.findByText("Casa"));
    expect(phoneCategory).toHaveTextContent("Casa");

    const amounts = screen.getAllByLabelText("Valor");
    const days = screen.getAllByLabelText("Dia do vencimento");
    for (const [index, amount] of amounts.entries()) {
      await session.type(amount, "1000");
      await session.type(days[index], "5");
    }
    await session.press(screen.getByRole("button", { name: "Continuar" }));
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    expect(post).toHaveBeenCalledWith("/api/onboarding", {
      body: expect.objectContaining({
        bills: [
          { name: "Celular", amount: "10.00", due_day: 5, category_id: "id-Casa" },
          { name: "Academia", amount: "10.00", due_day: 5, category_id: "id-Saúde" },
          { name: "saude", amount: "10.00", due_day: 5, category_id: "id-Saúde" },
        ],
      }),
    });
  });

  it("keeps Continuar off until the categories load and retries a failed load", async () => {
    const get = jest
      .spyOn(api, "GET")
      .mockResolvedValueOnce({
        data: undefined,
        error: { detail: "Boom" },
        response: new Response(null, { status: 500 }),
      })
      .mockResolvedValue({ data: categories, error: undefined, response: new Response() });
    const session = await renderFlow();
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
    await session.press(screen.getByText("Tentar de novo"));

    expect(get).toHaveBeenCalledTimes(2);
    await screen.findByText("Aluguel");
    expect(screen.queryByText("Não deu para carregar esta parte.")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continuar" })).toBeEnabled();
  });

  // 50 renders of a growing form take seconds under coverage; the default 5 s ceiling flaked.
  it("caps the bills at 50", async () => {
    mockCategories();
    const session = await renderFlow();
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    for (let row = 0; row < 50; row++) await fireEvent.press(screen.getByRole("button", { name: "Adicionar outra" }));
    expect(screen.queryByRole("button", { name: "Adicionar outra" })).not.toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Aluguel" }));
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    expect(screen.getByText("Até 50 contas.")).toBeOnTheScreen();
  }, 60_000);

  it("drops a suggestion when its chip is tapped again", async () => {
    mockCategories();
    const session = await renderFlow();
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    await session.press(screen.getByRole("button", { name: "Internet" }));
    expect(screen.getByLabelText("Valor")).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Internet" }));

    expect(screen.queryByLabelText("Valor")).not.toBeOnTheScreen();
  });

  it("keeps everything entered after a failed save and says so with fixed copy", async () => {
    mockCategories();
    answerOnboarding(500);
    const session = await renderFlow();
    await typeKeys(session, "7", "0", "0");
    await session.press(screen.getByRole("button", { name: "Continuar" }));
    await session.press(screen.getByRole("button", { name: "Aluguel" }));
    await session.type(screen.getByLabelText("Valor"), "100000");
    await session.type(screen.getByLabelText("Dia do vencimento"), "5");
    await session.press(screen.getByRole("button", { name: "Continuar" }));
    await session.press(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText(SAVE_FAILED)).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByDisplayValue("R$ 1.000,00")).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByLabelText("R$ 7,00")).toBeOnTheScreen();
  });

  it("sends the onboarding once on a double tap", async () => {
    mockCategories();
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const session = await renderFlow();
    await session.press(screen.getByRole("button", { name: "Continuar" }));
    await session.press(screen.getByRole("button", { name: "Pular por agora" }));

    const finish = screen.getByRole("button", { name: "Continuar" });
    await session.press(finish);
    await session.press(finish);

    expect(post).toHaveBeenCalledTimes(1);
  });

  it("steps back on Android back and does nothing on the first step", async () => {
    mockCategories();
    const backListeners: Parameters<typeof BackHandler.addEventListener>[1][] = [];
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, listener) => {
      backListeners.push(listener);
      return { remove: jest.fn() };
    });
    const pressBack = async () => {
      let handled: boolean | null | undefined;
      await act(async () => {
        handled = backListeners.at(-1)?.({ type: "hardwareBackPress", timeStamp: 0 });
      });
      return handled;
    };
    const session = await renderFlow();

    expect(await pressBack()).toBe(true);
    expect(screen.getByText("Quanto você tem hoje?")).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Continuar" }));
    expect(await pressBack()).toBe(true);

    expect(await screen.findByText("Quanto você tem hoje?")).toBeOnTheScreen();
  });
});
