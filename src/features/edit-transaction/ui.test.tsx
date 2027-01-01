import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

import { savingsCategoriesFixture, savingsEntriesFixture } from "@/entities/transaction/fixtures";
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

const roxinho: Schemas["Bill"] = {
  id: "card-roxinho",
  category_id: "id-Cartões",
  name: "Roxinho",
  due_day: 10,
  closing_day: 3,
  active: true,
  variable: true,
};

const unpaidFatura = { month: MONTH, total: "520.00", paid: "0.00" };

let bills: Schemas["Bill"][] = [];
let listedCategories: Schemas["Category"][] | "pending" = categories;

const mockGet = (rows: Schemas["Transaction"][] | Error | "pending" = [groceries]) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/categories")
      return listedCategories === "pending" ? new Promise(() => undefined) : ok(listedCategories);
    if (path === "/api/bills") return ok(bills);
    if (path === "/api/months/{month}/faturas/{card_id}") return ok(unpaidFatura);
    if (rows === "pending") return new Promise(() => undefined);
    if (rows instanceof Error) return Promise.reject(rows);
    return ok(rows);
  });

const renderSheet = async (transaction = groceries, readyText = "Lazer") => {
  mockGet();
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["transactions", MONTH, null], [transaction]);
  const onClose = jest.fn();
  const view = await render(<EditTransactionSheet transaction={transaction} onClose={onClose} />, {
    wrapper: createWrapper(queryClient),
  });
  await screen.findByText(readyText);
  return { onClose, queryClient, view, user: userEvent.setup() };
};

const pendingIds = () => [...useToastStore.getState().pendingIds];

beforeEach(() => {
  bills = [];
  listedCategories = categories;
  useToastStore.setState({ toast: null, pendingIds: new Set() });
});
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

  it("pins the keypad and Salvar under the form, like Lançar", async () => {
    await renderSheet();

    // The pinned footer comes first in the tree and shows last: its column runs bottom to top.
    const landmarks = screen.getAllByText(/^(R\$|Categoria|Hoje|1|Salvar|Excluir)$/, { includeHiddenElements: true });
    expect(landmarks.map((node) => node.props.children)).toEqual(["1", "Salvar", "R$", "Categoria", "Hoje", "Excluir"]);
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
    expect(pendingIds()).toEqual(["tx-1"]);
    expect(queryClient.getQueryData(["transactions", MONTH, null])).toEqual([groceries]);
    const toast = useToastStore.getState().toast;
    expect(toast?.message).toBe("Lançamento excluído");
    expect(deleteSpy).not.toHaveBeenCalled();

    await act(async () => toast?.onExpire?.());

    expect(deleteSpy).toHaveBeenCalledWith("/api/transactions/{id}", {
      params: { path: { id: "tx-1" }, query: { scope: "this" } },
    });
    await waitFor(() => expect(pendingIds()).toEqual([]));
  });

  it("Desfazer sends no DELETE and shows the row again", async () => {
    const deleteSpy = jest.spyOn(api, "DELETE");
    const { user } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Excluir" }));
    await act(async () => useToastStore.getState().toast?.onUndo?.());

    expect(deleteSpy).not.toHaveBeenCalled();
    expect(pendingIds()).toEqual([]);
  });

  it.each([
    [422, "urn:soldi:error:insufficient-cofrinho", "O cofrinho ficaria negativo."],
    [500, "about:blank", "Não foi possível excluir. Tente de novo."],
  ])("says a failed delete (%i) in an error toast after the sheet is gone", async (status, type, message) => {
    jest.spyOn(api, "DELETE").mockResolvedValue({
      data: undefined,
      error: { detail: "Entry 7 missing in table entries", status, title: "Problem", type },
      response: new Response(null, { status }),
    });
    const { user, view } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Excluir" }));
    const toast = useToastStore.getState().toast;
    await view.unmount();
    await act(async () => toast?.onExpire?.());

    await waitFor(() => expect(useToastStore.getState().toast).toEqual({ message, tone: "error" }));
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith("error");
    await waitFor(() => expect(pendingIds()).toEqual([]));
  });

  it("says the broken rule in fixed copy when a save is refused", async () => {
    jest.spyOn(api, "PATCH").mockResolvedValue({
      data: undefined,
      error: {
        detail: "This cofrinho was deleted.",
        status: 422,
        title: "Rule broken",
        type: "urn:soldi:error:archived-cofrinho",
      },
      response: new Response(null, { status: 422 }),
    });
    const { user } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Esse cofrinho está arquivado.")).toBeOnTheScreen();
    expect(screen.queryByText(/was deleted/)).not.toBeOnTheScreen();
  });

  describe("of a cofrinho", () => {
    const { deposit, freeDeposit, withdrawal, freeWithdrawal } = savingsEntriesFixture;
    const savedBody = (categoryId: string) =>
      expect.objectContaining({ body: expect.objectContaining({ category_id: categoryId }) });
    beforeEach(() => {
      listedCategories = savingsCategoriesFixture;
    });

    it("lists every cofrinho for a deposit, its own selected, never the income Resgate", async () => {
      await renderSheet(deposit, "Cofrinho ou categoria");

      expect(screen.getByText("Valor guardado")).toBeOnTheScreen();
      expect(screen.queryByText("Categoria")).not.toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Viagem" })).toBeSelected();
      expect(screen.getByRole("button", { name: "Economia" })).not.toBeSelected();
      expect(screen.getByRole("button", { name: "Notebook" })).not.toBeSelected();
      expect(screen.queryByRole("button", { name: "Resgate" })).not.toBeOnTheScreen();
    });

    it("selects Economia for a deposit in Reserva Livre", async () => {
      await renderSheet(freeDeposit, "Cofrinho ou categoria");

      expect(screen.getByRole("button", { name: "Economia" })).toBeSelected();
    });

    it("moves a deposit to a plain category or to another cofrinho", async () => {
      const patchSpy = jest.spyOn(api, "PATCH").mockReturnValue(ok(deposit));
      const { onClose, user } = await renderSheet(deposit, "Cofrinho ou categoria");

      await user.press(screen.getByRole("button", { name: "Energia" }));
      await user.press(screen.getByRole("button", { name: "Salvar" }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(patchSpy).toHaveBeenLastCalledWith("/api/transactions/{id}", savedBody("cat-Energia"));

      expect(screen.getByText("Cofrinho ou categoria")).toBeOnTheScreen();
      expect(screen.getByText("Valor guardado")).toBeOnTheScreen();
      await user.press(screen.getByRole("button", { name: "Notebook" }));
      await user.press(screen.getByRole("button", { name: "Salvar" }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
      expect(patchSpy).toHaveBeenLastCalledWith("/api/transactions/{id}", savedBody("cat-Notebook"));
    });

    it("names the cofrinho of a resgate in place of the category and still sends the stored one", async () => {
      const patchSpy = jest.spyOn(api, "PATCH").mockReturnValue(ok(withdrawal));
      const { onClose, user } = await renderSheet(withdrawal, "Saiu do cofrinho Viagem");

      expect(screen.getByText("Valor resgatado")).toBeOnTheScreen();
      expect(screen.queryByText(/categoria/i)).not.toBeOnTheScreen();
      expect(screen.queryByTestId("category-row")).not.toBeOnTheScreen();
      await user.press(screen.getByRole("button", { name: "Salvar" }));

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(patchSpy).toHaveBeenCalledWith("/api/transactions/{id}", savedBody("cat-Resgate"));
    });

    it("says a resgate left Reserva Livre", async () => {
      await renderSheet(freeWithdrawal, "Saiu da Reserva Livre");

      expect(screen.queryByText(/Saiu do cofrinho/)).not.toBeOnTheScreen();
    });

    it("names no cofrinho of a resgate while the categories load", async () => {
      listedCategories = "pending";
      await renderSheet(withdrawal, "Valor resgatado");

      expect(screen.queryByText(/^Saiu d/)).not.toBeOnTheScreen();
    });

    it("keeps the shared copy when an edit would leave the cofrinho short", async () => {
      jest.spyOn(api, "PATCH").mockResolvedValue({
        data: undefined,
        error: { detail: "x", status: 422, title: "Rule", type: "urn:soldi:error:insufficient-cofrinho" },
        response: new Response(null, { status: 422 }),
      });
      const { user } = await renderSheet(withdrawal, "Saiu do cofrinho Viagem");

      await user.press(screen.getByRole("button", { name: "Salvar" }));

      expect(await screen.findByText("O cofrinho ficaria negativo.")).toBeOnTheScreen();
    });

    it("keeps Categoria and no amount label on a plain bill", async () => {
      const [, , , , housing] = savingsCategoriesFixture;
      await renderSheet({ ...groceries, kind: "bill", category: housing }, "Categoria");

      expect(screen.queryByText(/^Valor /)).not.toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Viagem" })).not.toBeOnTheScreen();
    });
  });

  it("moves a Diário entry onto a card", async () => {
    bills = [roxinho];
    const patchSpy = jest.spyOn(api, "PATCH").mockReturnValue(ok(groceries));
    const { onClose, user } = await renderSheet();

    await user.press(await screen.findByText("Roxinho"));
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patchSpy).toHaveBeenCalledWith(
      "/api/transactions/{id}",
      expect.objectContaining({ body: expect.objectContaining({ card_id: "card-roxinho" }) }),
    );
  });

  describe("on a settled fatura", () => {
    const purchase = { ...groceries, card_id: "card-roxinho" };
    const settled = { month: MONTH, total: "520.00", paid: "520.00" };
    const passed = /^Fatura de .+ passou para R\$\s520,00$/;

    const openPurchase = async () => {
      bills = [roxinho];
      const sheet = await renderSheet(purchase);
      await screen.findByText("Roxinho");
      jest.spyOn(api, "GET").mockImplementation((path) => ok(path === "/api/bills" ? bills : settled));
      return sheet;
    };

    it("says the new total once the purchase is edited", async () => {
      jest.spyOn(api, "PATCH").mockReturnValue(ok({ ...purchase, amount: "200.00" }));
      const { user } = await openPurchase();
      await user.press(screen.getByRole("button", { name: "Salvar" }));

      await waitFor(() => expect(useToastStore.getState().toast?.message).toMatch(passed));
    });

    it("says the new total once the deferred delete is sent", async () => {
      jest
        .spyOn(api, "DELETE")
        .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
      const { user } = await openPurchase();
      await user.press(screen.getByRole("button", { name: "Excluir" }));
      expect(useToastStore.getState().toast?.message).toBe("Lançamento excluído");
      const { toast } = useToastStore.getState();
      useToastStore.setState({ toast: null });
      await act(async () => toast?.onExpire?.());

      await waitFor(() => expect(useToastStore.getState().toast?.message).toMatch(passed));
    });
  });

  it("takes the card off with null and leaves an unchanged card out", async () => {
    bills = [roxinho];
    const patchSpy = jest.spyOn(api, "PATCH").mockReturnValue(ok(groceries));
    const { onClose, user } = await renderSheet({ ...groceries, card_id: "card-roxinho" });

    expect(await screen.findByRole("radio", { name: "Roxinho" })).toBeChecked();
    await user.press(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    const unchanged = { amount: "184.31", category_id: "id-Mercado", date: TODAY, note: "Pão de Açúcar" };
    expect(patchSpy).toHaveBeenNthCalledWith(1, "/api/transactions/{id}", expect.objectContaining({ body: unchanged }));

    await user.press(screen.getByText("Saldo"));
    await user.press(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
    expect(patchSpy).toHaveBeenNthCalledWith(
      2,
      "/api/transactions/{id}",
      expect.objectContaining({ body: { ...unchanged, card_id: null } }),
    );
  });

  it("offers no card on a Saída entry", async () => {
    bills = [roxinho];
    await renderSheet({ ...groceries, kind: "bill" }, "Editar lançamento");
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(screen.queryByText("Pagar com")).not.toBeOnTheScreen();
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

  it("treats an entry waiting on its delete toast as gone", async () => {
    useToastStore.setState({ pendingIds: new Set(["tx-1"]) });
    await renderById([groceries]);

    expect(await screen.findByText("Lançamento não encontrado")).toBeOnTheScreen();
    expect(screen.queryByText("Editar lançamento")).not.toBeOnTheScreen();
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

describe("EditTransactionSheet series", () => {
  const series = (extra: Partial<Schemas["TransactionSeries"]> = {}): Schemas["TransactionSeries"] => ({
    id: "series-netflix",
    position: 3,
    total: 12,
    last_date: "2027-08-09",
    every: "month",
    open_ended: false,
    ...extra,
  });
  const netflix: Schemas["Transaction"] = {
    ...groceries,
    id: "tx-netflix",
    amount: "39.90",
    note: "Netflix",
    series: series(),
  };
  const cafe: Schemas["Transaction"] = {
    ...groceries,
    id: "tx-cafe",
    amount: "8.50",
    note: "Café",
    series: series({ id: "series-cafe", position: 4, total: 20, every: "day" }),
  };
  const DAY = Number(YESTERDAY.slice(8, 10));

  it("shows no series block on a single entry", async () => {
    await renderSheet();
    expect(screen.queryByText(/Parte de uma série/)).not.toBeOnTheScreen();
    expect(screen.queryByText("Meses na série")).not.toBeOnTheScreen();
  });

  it("names the series and its position, without Toda a série past the first member", async () => {
    await renderSheet(netflix);

    expect(screen.getByText("Parte de uma série de 12")).toBeOnTheScreen();
    expect(screen.getByText("↻ 3/12")).toBeOnTheScreen();
    expect(screen.getByText("Só este")).toBeOnTheScreen();
    expect(screen.getByText("Este e os próximos")).toBeOnTheScreen();
    expect(screen.queryByText("Toda a série")).not.toBeOnTheScreen();
  });

  it("offers Toda a série on the first member", async () => {
    await renderSheet({ ...netflix, series: series({ position: 1 }) });
    expect(screen.getByText("Toda a série")).toBeOnTheScreen();
  });

  it("updates the stepper helper per tap with the count and the end month", async () => {
    const { user } = await renderSheet(netflix);

    await user.press(screen.getByRole("button", { name: "Mais um mês" }));
    expect(screen.getByTestId("series-months")).toHaveTextContent("13");
    expect(screen.getByText("+1× R$ 39,90 · até set 2027")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Mais um mês" }));
    expect(screen.getByText("+2× R$ 39,90 · até out 2027")).toBeOnTheScreen();
    for (let tap = 0; tap < 4; tap += 1) await user.press(screen.getByRole("button", { name: "Menos um mês" }));
    expect(screen.getByText("Remove os 2 últimos")).toBeOnTheScreen();
  });

  it("never shrinks the series below this entry", async () => {
    const { user } = await renderSheet({ ...netflix, series: series({ position: 3, total: 3 }) });

    await user.press(screen.getByRole("button", { name: "Menos um mês" }));

    expect(screen.getByTestId("series-months")).toHaveTextContent("3");
    expect(screen.queryByText(/Remove os/)).not.toBeOnTheScreen();
  });

  it("has no stepper on an open series", async () => {
    await renderSheet({ ...netflix, series: series({ open_ended: true }) });
    expect(screen.getByText("↻ Todo mês")).toBeOnTheScreen();
    expect(screen.queryByText("Meses na série")).not.toBeOnTheScreen();
  });

  it("saves this and the following members with the new length and says the series was resized", async () => {
    const patchSpy = jest.spyOn(api, "PATCH").mockReturnValue(ok(netflix));
    const { user } = await renderSheet(netflix);

    await user.press(screen.getByText("Este e os próximos"));
    await user.press(screen.getByRole("button", { name: "Mais um mês" }));
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(patchSpy).toHaveBeenCalled());
    expect(patchSpy).toHaveBeenCalledWith("/api/transactions/{id}", {
      params: { path: { id: "tx-netflix" }, query: { scope: "following" } },
      body: { amount: "39.90", category_id: "id-Mercado", date: TODAY, note: "Netflix", repeat_months: 13 },
    });
    await waitFor(() => expect(useToastStore.getState().toast?.message).toBe("Série ajustada para 13 meses"));
  });

  it("moves the following members to the new day and says so", async () => {
    jest.spyOn(api, "PATCH").mockReturnValue(ok(netflix));
    const sameMonth = `${YESTERDAY.slice(0, 8)}${YESTERDAY.endsWith("-28") ? "27" : "28"}`;
    const { user } = await renderSheet({ ...netflix, date: sameMonth });

    await user.press(screen.getByText("Este e os próximos"));
    await user.press(screen.getByText("Ontem"));
    expect(screen.getByText(`Os próximos também vão para o dia ${DAY}.`)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(useToastStore.getState().toast?.message).toBe(`Série movida para o dia ${DAY}`));
  });

  it("moves only this member of a daily series", async () => {
    const patchSpy = jest.spyOn(api, "PATCH").mockReturnValue(ok(cafe));
    const { user } = await renderSheet(cafe);

    await user.press(screen.getByText("Este e os próximos"));
    await user.press(screen.getByText("Ontem"));
    expect(screen.getByText("Só este pode mudar de dia; os próximos ficam no mesmo dia.")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Este e os próximos" })).toBeDisabled();
    expect(screen.queryByText("Meses na série")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(patchSpy).toHaveBeenCalled());
    expect(patchSpy).toHaveBeenCalledWith(
      "/api/transactions/{id}",
      expect.objectContaining({ params: { path: { id: "tx-cafe" }, query: { scope: "this" } } }),
    );
  });

  it("edits only this member when the new date leaves the series' month", async () => {
    const patchSpy = jest.spyOn(api, "PATCH").mockReturnValue(ok(netflix));
    const { user } = await renderSheet({ ...netflix, date: "2099-01-15" });

    await user.press(screen.getByText("Este e os próximos"));
    await user.press(screen.getByText("Hoje"));

    expect(
      screen.getByText("Com a série, a data só muda dentro do mesmo período. Só este lançamento será alterado."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Este e os próximos" })).toBeDisabled();
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(patchSpy).toHaveBeenCalled());
    expect(patchSpy).toHaveBeenCalledWith(
      "/api/transactions/{id}",
      expect.objectContaining({ params: { path: { id: "tx-netflix" }, query: { scope: "this" } } }),
    );
    await waitFor(() => expect(useToastStore.getState().toast?.message).toBe("Lançamento salvo"));
  });

  it("asks Excluir quais? in the sheet and names the count of the chosen scope", async () => {
    const deleteSpy = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const { onClose, queryClient, user } = await renderSheet(netflix);
    const earlier = { ...netflix, id: "tx-earlier", date: previousDay(YESTERDAY), series: series({ position: 2 }) };
    const later = { ...netflix, id: "tx-later", date: "2099-01-01", series: series({ position: 4 }) };
    queryClient.setQueryData(["transactions", "2099-01", null], [later]);
    queryClient.setQueryData(["transactions", MONTH, null], [earlier, netflix]);

    await user.press(screen.getByRole("button", { name: "Excluir" }));
    expect(screen.getByText("Excluir quais?")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Excluir 1 lançamento" })).toBeOnTheScreen();
    await user.press(screen.getByText("Este e os próximos"));
    await user.press(screen.getByRole("button", { name: "Excluir 10 lançamentos" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(pendingIds().sort()).toEqual(["tx-later", "tx-netflix"]);
    const toast = useToastStore.getState().toast;
    expect(toast?.message).toBe("10 lançamentos excluídos");
    expect(deleteSpy).not.toHaveBeenCalled();
    await act(async () => toast?.onExpire?.());
    expect(deleteSpy).toHaveBeenCalledWith("/api/transactions/{id}", {
      params: { path: { id: "tx-netflix" }, query: { scope: "following" } },
    });
  });

  it("deletes the whole series from the first member", async () => {
    const { queryClient, user } = await renderSheet({ ...netflix, series: series({ position: 1 }) });
    const sibling = { ...netflix, id: "tx-sibling", date: "2000-01-01" };
    queryClient.setQueryData(["transactions", "2000-01", null], [sibling]);

    await user.press(screen.getByRole("button", { name: "Excluir" }));
    await user.press(screen.getByText("Toda a série"));
    await user.press(screen.getByRole("button", { name: "Excluir 12 lançamentos" }));

    expect(pendingIds()).toContain("tx-sibling");
  });

  it("goes back to the form from Excluir quais?", async () => {
    const { onClose, user } = await renderSheet(netflix);

    await user.press(screen.getByRole("button", { name: "Excluir" }));
    await user.press(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.getByText("Editar lançamento")).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });
});
