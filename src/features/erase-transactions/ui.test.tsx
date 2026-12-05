import { render, screen, userEvent } from "@testing-library/react-native";

import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { EraseTransactionsSheet } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-haptics", () => ({ selectionAsync: jest.fn(async () => undefined) }));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const COUNTS: Record<string, number> = { "2026-11": 42, "2026": 1, all: 0 };

const mockCount = () =>
  jest.spyOn(api, "GET").mockImplementation((_path, init) => {
    const { period } = (init as { params: { query: { period: string } } }).params.query;
    return Promise.resolve({ data: { count: COUNTS[period] }, error: undefined, response: new Response() });
  });

const renderSheet = async () => {
  const onClose = jest.fn();
  await render(<EraseTransactionsSheet onClose={onClose} />, { wrapper: createWrapper() });
  return { onClose, user: userEvent.setup() };
};

const confirmField = () => screen.getByLabelText("Digite APAGAR para confirmar");
const submit = () => screen.getByRole("button", { name: "Apagar" });

beforeEach(() => useToastStore.setState({ toast: null }));
afterEach(() => jest.restoreAllMocks());

describe("EraseTransactionsSheet", () => {
  it("counts the entries of each scope", async () => {
    mockCount();
    const { user } = await renderSheet();

    expect(
      await screen.findByText("Apaga 42 lançamentos de novembro de 2026. Não dá para desfazer."),
    ).toBeOnTheScreen();
    await user.press(screen.getByText("Este ano"));
    expect(await screen.findByText("Apaga 1 lançamento de 2026. Não dá para desfazer.")).toBeOnTheScreen();
    await user.press(screen.getByText("Tudo"));
    expect(await screen.findByText("Nenhum lançamento para apagar.")).toBeOnTheScreen();
  });

  it("keeps Apagar off until APAGAR is typed exactly", async () => {
    mockCount();
    const { user } = await renderSheet();
    await screen.findByText(/Apaga 42/);

    await user.type(confirmField(), "apagar");
    expect(submit()).toBeDisabled();
    await user.clear(confirmField());
    await user.type(confirmField(), "APAGAR");
    expect(submit()).toBeEnabled();
  });

  it("keeps Apagar off when the scope has nothing to erase", async () => {
    mockCount();
    const { user } = await renderSheet();
    await user.press(screen.getByText("Tudo"));
    await screen.findByText("Nenhum lançamento para apagar.");

    await user.type(confirmField(), "APAGAR");

    expect(submit()).toBeDisabled();
  });

  it("erases the scope, says so and closes", async () => {
    mockCount();
    const remove = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: { deleted: 42 }, error: undefined, response: new Response() });
    const { onClose, user } = await renderSheet();
    await screen.findByText(/Apaga 42/);

    await user.type(confirmField(), "APAGAR");
    await user.press(submit());

    expect(remove).toHaveBeenCalledWith("/api/transactions", { params: { query: { period: "2026-11" } } });
    expect(useToastStore.getState().toast?.message).toBe("Lançamentos apagados");
    expect(onClose).toHaveBeenCalled();
  });

  it("stays open and says so when the erase fails", async () => {
    mockCount();
    jest.spyOn(api, "DELETE").mockRejectedValue(new TypeError("Network request failed"));
    const { onClose, user } = await renderSheet();
    await screen.findByText(/Apaga 42/);

    await user.type(confirmField(), "APAGAR");
    await user.press(submit());

    expect(await screen.findByText("Não foi possível apagar. Tente de novo.")).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("offers a retry when the count fails", async () => {
    jest.spyOn(api, "GET").mockRejectedValue(new TypeError("Network request failed"));
    await renderSheet();

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    expect(submit()).toBeDisabled();
  });
});
