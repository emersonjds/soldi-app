import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

import { cofrinhosMockFixture } from "@/entities/cofrinho/fixtures";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { MoveCofrinhoById } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const [reserva] = cofrinhosMockFixture.items;
const created = { data: { id: "tx-1" }, error: undefined, response: new Response(null, { status: 201 }) };
const insufficient = {
  data: undefined,
  error: { status: 422, title: "Rule", detail: "x", type: "urn:soldi:error:insufficient-cofrinho" },
  response: new Response(null, { status: 422 }),
};

const renderSheet = async (action: "save" | "withdraw", cofrinhoId = reserva.category_id) => {
  jest
    .spyOn(api, "GET")
    .mockResolvedValue({ data: cofrinhosMockFixture, error: undefined, response: new Response(null, { status: 200 }) });
  const onClose = jest.fn();
  await render(<MoveCofrinhoById cofrinhoId={cofrinhoId} action={action} onClose={onClose} />, {
    wrapper: createWrapper(),
  });
  return { onClose, user: userEvent.setup() };
};

const type = async (user: ReturnType<typeof userEvent.setup>, digits: string) => {
  for (const digit of digits) await user.press(screen.getByText(digit));
};

describe("MoveCofrinhoById", () => {
  beforeEach(() => act(() => useSelectedMonth.setState({ month: "2026-11" })));
  afterEach(() => jest.restoreAllMocks());

  it("saves the typed amount in the cofrinho, celebrates and closes", async () => {
    const post = jest.spyOn(api, "POST").mockResolvedValue(created);
    const { user, onClose } = await renderSheet("save");

    expect(await screen.findByText("Guardar em Reserva de emergência")).toBeOnTheScreen();
    await type(user, "5000");
    await user.press(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { date: "2026-11-10", amount: "50.00", kind: "bill", category_id: reserva.category_id },
    });
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
  });

  it("asks for an amount above zero", async () => {
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet("save");

    await user.press(await screen.findByRole("button", { name: "Guardar" }));

    expect(screen.getByText("Informe um valor")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("blocks a resgate above the cofrinho's balance before asking the API", async () => {
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet("withdraw");

    expect(await screen.findByText("Resgatar de Reserva de emergência")).toBeOnTheScreen();
    await type(user, "320001");
    await user.press(screen.getByRole("button", { name: "Resgatar" }));

    expect(screen.getByText(/^Você tem R\$\s3\.200,00 neste cofrinho$/)).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("withdraws up to the balance and keeps the sheet with the fixed copy when the API refuses", async () => {
    const post = jest.spyOn(api, "POST").mockResolvedValue(insufficient);
    const { user, onClose } = await renderSheet("withdraw");

    await screen.findByText("Resgatar de Reserva de emergência");
    await type(user, "320000");
    await user.press(screen.getByRole("button", { name: "Resgatar" }));

    expect(await screen.findByText("O cofrinho ficaria negativo.")).toBeOnTheScreen();
    expect(post).toHaveBeenCalledWith("/api/cofrinhos/{category_id}/withdraw", {
      params: { path: { category_id: reserva.category_id } },
      body: { date: "2026-11-10", amount: "3200.00" },
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
  });

  it("shows the fixed save copy when offline", async () => {
    jest.spyOn(api, "POST").mockRejectedValue(new TypeError("Network request failed"));
    const { user } = await renderSheet("save");

    await screen.findByText("Guardar em Reserva de emergência");
    await type(user, "100");
    await user.press(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Não foi possível salvar. Tente de novo.")).toBeOnTheScreen();
  });

  it("sends one request on a double tap", async () => {
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderSheet("save");

    await screen.findByText("Guardar em Reserva de emergência");
    await type(user, "100");
    const save = screen.getByRole("button", { name: "Guardar" });
    await user.press(save);
    await user.press(save);

    expect(post).toHaveBeenCalledTimes(1);
  });

  it("shows the offline copy when the cofrinho cannot load, and retries", async () => {
    jest
      .spyOn(api, "GET")
      .mockRejectedValueOnce(new TypeError("Network request failed"))
      .mockResolvedValue({
        data: cofrinhosMockFixture,
        error: undefined,
        response: new Response(null, { status: 200 }),
      });
    await render(<MoveCofrinhoById cofrinhoId={reserva.category_id} action="save" onClose={jest.fn()} />, {
      wrapper: createWrapper(),
    });

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("Guardar em Reserva de emergência")).toBeOnTheScreen();
  });

  it("says the cofrinho is gone when it is no longer listed, and closes", async () => {
    const { user, onClose } = await renderSheet("save", "cof-archived");

    expect(await screen.findByText("Cofrinho não encontrado")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalled();
  });
});
