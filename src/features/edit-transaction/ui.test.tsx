import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { previousDay, todayISO } from "@/shared/lib/date";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { EditTransactionById, EditTransactionSheet } from "./ui";

jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

const TODAY = todayISO();
const YESTERDAY = previousDay(TODAY);
const MONTH = TODAY.slice(0, 7);

const category = (name: string, kind: Schemas["CategoryKind"]): Schemas["Category"] => ({
  id: `id-${name}`,
  name,
  kind,
  color: "cat-3",
  icon: "shopping-cart",
  is_card_group: false,
  is_savings: false,
});

const market = category("Mercado", "daily");
const leisure = category("Lazer", "daily");
const categories = [market, leisure, category("Salário", "income")];

const groceries: Schemas["Transaction"] = {
  id: "tx-1",
  amount: "184.31",
  category: market,
  date: TODAY,
  kind: "daily",
  note: "Pão de Açúcar",
};

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";
const GONE = "Lançamento não encontrado. Ele pode ter sido apagado.";

const ok = <Data,>(data: Data) => Promise.resolve({ data, error: undefined, response: new Response() });

const problem = (status: number) => ({
  data: undefined,
  error: { detail: "Entry 7 missing in table entries", status, title: "Problem", type: "urn:soldi:error:x" },
  response: new Response(null, { status }),
});

const mockGet = (rows: Schemas["Transaction"][] | Error | "pending" = [groceries]) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/categories") return ok(categories);
    if (rows === "pending") return new Promise(() => undefined);
    if (rows instanceof Error) return Promise.reject(rows);
    return ok(rows);
  });

const renderSheet = async (transaction = groceries) => {
  mockGet();
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["transactions", MONTH, null], [transaction]);
  const onClose = jest.fn();
  const view = await render(<EditTransactionSheet transaction={transaction} onClose={onClose} />, {
    wrapper: createWrapper(queryClient),
  });
  await screen.findByText("Lazer");
  return { onClose, queryClient, view, user: userEvent.setup() };
};

beforeEach(() => useToastStore.setState({ toast: null }));
afterEach(() => jest.restoreAllMocks());

describe("EditTransactionSheet", () => {
  it("opens the entry prefilled under Editar lançamento", async () => {
    await renderSheet();

    expect(screen.getByText("Editar lançamento")).toBeOnTheScreen();
    expect(screen.getByLabelText("R$ 184,31")).toBeOnTheScreen();
    expect(screen.getByLabelText("Observação")).toHaveDisplayValue("Pão de Açúcar");
    expect(screen.getByRole("button", { name: "Salvar" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Excluir" })).toBeOnTheScreen();
  });

  it("saves the new amount, category and day as decimal strings, then closes with Lançamento salvo", async () => {
    const patchSpy = jest.spyOn(api, "PATCH").mockReturnValue(ok(groceries));
    const { onClose, user } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Apagar" }));
    await user.press(screen.getByRole("button", { name: "5" }));
    await user.press(screen.getByText("Lazer"));
    await user.press(screen.getByText("Ontem"));
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(patchSpy).toHaveBeenCalledWith("/api/transactions/{id}", {
      params: { path: { id: "tx-1" }, query: { scope: "this" } },
      body: { amount: "184.35", category_id: "id-Lazer", date: YESTERDAY, note: "Pão de Açúcar" },
    });
    expect(useToastStore.getState().toast?.message).toBe("Lançamento salvo");
  });

  it("clears the note with null", async () => {
    const patchSpy = jest.spyOn(api, "PATCH").mockReturnValue(ok(groceries));
    const { user } = await renderSheet();

    await user.clear(screen.getByLabelText("Observação"));
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(patchSpy).toHaveBeenCalled());
    expect(patchSpy).toHaveBeenCalledWith(
      "/api/transactions/{id}",
      expect.objectContaining({ body: expect.objectContaining({ note: null }) }),
    );
  });

  it.each([
    [404, GONE],
    [500, SAVE_FAILED],
  ])("keeps the sheet and fixed copy on a %i, never the server's text", async (status, message) => {
    jest.spyOn(api, "PATCH").mockResolvedValue(problem(status));
    const { onClose, user } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.queryByText(/Entry 7/)).not.toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not close again when the sheet was already closed before the save answered", async () => {
    let answer: () => void = () => undefined;
    jest.spyOn(api, "PATCH").mockReturnValue(new Promise((resolve) => (answer = () => resolve(ok(groceries)))));
    const { onClose, user, view } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Salvar" }));
    await view.unmount();
    await act(async () => answer());

    expect(onClose).not.toHaveBeenCalled();
  });

  it("Excluir closes, hides the row and only deletes once the undo toast runs out", async () => {
    const deleteSpy = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const { onClose, queryClient, user } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Excluir" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(["transactions", MONTH, null])).toEqual([]);
    const toast = useToastStore.getState().toast;
    expect(toast?.message).toBe("Lançamento excluído");
    expect(deleteSpy).not.toHaveBeenCalled();

    await act(async () => toast?.onExpire?.());

    expect(deleteSpy).toHaveBeenCalledWith("/api/transactions/{id}", {
      params: { path: { id: "tx-1" }, query: { scope: "this" } },
    });
  });

  it("Desfazer sends no DELETE and reloads the lists from the server", async () => {
    const deleteSpy = jest.spyOn(api, "DELETE");
    const { queryClient, user } = await renderSheet();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");

    await user.press(screen.getByRole("button", { name: "Excluir" }));
    await act(async () => useToastStore.getState().toast?.onUndo?.());

    expect(deleteSpy).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["transactions"] });
  });
});

describe("EditTransactionById", () => {
  const renderById = async (rows: Parameters<typeof mockGet>[0], id = "tx-1") => {
    mockGet(rows);
    const queryClient = createTestQueryClient();
    const onClose = jest.fn();
    await render(<EditTransactionById id={id} month={MONTH} onClose={onClose} />, {
      wrapper: createWrapper(queryClient),
    });
    return { onClose, queryClient };
  };

  it("waits for the month's entries", async () => {
    await renderById("pending");
    expect(screen.getByLabelText("Carregando lançamento")).toBeOnTheScreen();
  });

  it("opens the entry of that id from the month's list", async () => {
    await renderById([groceries]);
    expect(await screen.findByText("Editar lançamento")).toBeOnTheScreen();
  });

  it("says the entry is gone when the month no longer has it", async () => {
    const { onClose } = await renderById([groceries], "tx-gone");

    expect(await screen.findByText("Lançamento não encontrado")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("offers a retry when the month fails to load", async () => {
    await renderById(new TypeError("Network request failed"));
    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
  });

  it("keeps the sheet while it closes after the row was hidden", async () => {
    const { queryClient } = await renderById([groceries]);
    await screen.findByText("Editar lançamento");

    await act(() => queryClient.setQueryData(["transactions", MONTH, null], []));

    expect(screen.getByText("Editar lançamento")).toBeOnTheScreen();
  });
});
