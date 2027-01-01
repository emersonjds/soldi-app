import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import type { Bill, BillOfMonth } from "@/entities/bill/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { setPending, useToastStore } from "@/shared/ui/undo-toast";

import { MonthAmountById, ThisMonth } from "./this-month";

jest.mock("expo-router", () => ({ router: { replace: jest.fn() } }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const power: Bill = {
  id: "bill-1",
  category_id: "cat-1",
  name: "Luz",
  amount: "180.00",
  due_day: 10,
  active: true,
  variable: false,
};

const powerRow: BillOfMonth = {
  bill_id: "bill-1",
  name: "Luz",
  icon: "bolt",
  color: "cat-3",
  amount: "180.00",
  due_date: "2026-11-10",
  paid: false,
  overdue: false,
  lands_on: "2026-11-10",
  is_card: false,
  variable: false,
  adjusted: false,
  skipped: false,
};

const monthOf = (row: BillOfMonth): Schemas["MonthView"] => ({
  month: "2026-11",
  balance_today: "0.00",
  balance_today_tier: "green",
  projected_balance: "0.00",
  projected_tier: "green",
  bills_of_month: [row],
  days: [],
  savings: { saved: "0.00" },
  totals: { income: "0.00", performance: "0.00", saved: "0.00", spent: "0.00" },
});

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const noContent = { data: undefined, error: undefined, response: new Response(null, { status: 204 }) };

const refusal = {
  data: undefined,
  error: { detail: "Nada nesse mês", status: 422, title: "Unprocessable", type: "urn:soldi:error:month-outside-bill" },
  response: new Response(null, { status: 422 }),
};

const mockApi = (row: Partial<BillOfMonth> = {}) =>
  jest
    .spyOn(api, "GET")
    .mockImplementation((path) => ok(path === "/api/bills" ? [power] : monthOf({ ...powerRow, ...row })));

const renderSection = async (row: Partial<BillOfMonth> = {}, month?: string) => {
  mockApi(row);
  const onClose = jest.fn();
  await render(<ThisMonth bill={power} month={month} onClose={onClose} />, { wrapper: createWrapper() });
  return { onClose, user: userEvent.setup() };
};

const renderAmountSheet = async (row: Partial<BillOfMonth> = {}) => {
  mockApi(row);
  const onClose = jest.fn();
  await render(<MonthAmountById billId="bill-1" month="2026-11" onClose={onClose} />, { wrapper: createWrapper() });
  await screen.findByText("Luz em novembro");
  return { onClose, user: userEvent.setup() };
};

const currentToast = () => useToastStore.getState().toast;

const putOf = (body: Schemas["SetBillMonth"]) => [
  "/api/bills/{id}/months/{month}",
  { params: { path: { id: "bill-1", month: "2026-11" } }, body },
];

const deleteOf = ["/api/bills/{id}/months/{month}", { params: { path: { id: "bill-1", month: "2026-11" } } }];

describe("ThisMonth", () => {
  beforeEach(() => useSelectedMonth.getState().setMonth("2026-11"));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    useSelectedMonth.getState().reset();
    useToastStore.setState({ toast: null });
  });

  it("offers this month's amount, another payment and the month delete for an unpaid fixed bill", async () => {
    await renderSection();

    expect(await screen.findByText("Só em novembro")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Mudar o valor deste mês" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pagar em outra data ou valor" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Excluir só de novembro" })).toBeOnTheScreen();
  });

  it("opens the month's amount sheet in place of the edit sheet", async () => {
    const { user } = await renderSection();

    await user.press(await screen.findByRole("button", { name: "Mudar o valor deste mês" }));

    expect(router.replace).toHaveBeenCalledWith({
      pathname: "/bills/[id]/month",
      params: { id: "bill-1", month: "2026-11" },
    });
  });

  it("opens the pay sheet for another date or amount", async () => {
    const { user } = await renderSection();

    await user.press(await screen.findByRole("button", { name: "Pagar em outra data ou valor" }));

    expect(router.replace).toHaveBeenCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: "bill-1", month: "2026-11" },
    });
  });

  it("leaves Pagar em outra data ou valor to Pagar on a variable bill", async () => {
    await renderSection({ variable: true });

    await screen.findByText("Só em novembro");
    expect(screen.queryByRole("button", { name: "Pagar em outra data ou valor" })).not.toBeOnTheScreen();
  });

  it("acts on the asked month, not on the one open on Mês", async () => {
    const { user } = await renderSection({ due_date: "2026-10-10" }, "2026-10");

    expect(await screen.findByText("Só em outubro")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Pagar em outra data ou valor" }));

    expect(router.replace).toHaveBeenLastCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: "bill-1", month: "2026-10" },
    });
  });

  it.each([[false], [true]])("still offers to pay a removed month, variable amount %p", async (variable) => {
    const { user } = await renderSection({ skipped: true, variable });

    await user.press(await screen.findByRole("button", { name: "Pagar em outra data ou valor" }));

    expect(router.replace).toHaveBeenCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: "bill-1", month: "2026-11" },
    });
    expect(screen.queryByRole("button", { name: "Mudar o valor deste mês" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Excluir só de novembro" })).not.toBeOnTheScreen();
  });

  it("only leads a paid month to its payment, listed under the month it was paid", async () => {
    const { user } = await renderSection({ paid: true, payment_date: "2026-12-04", transaction_id: "tx-luz" });

    expect(await screen.findByText("Só em novembro")).toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await user.press(screen.getByRole("button", { name: "Ver pagamento de novembro" }));

    expect(router.replace).toHaveBeenCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-luz", month: "2026-12" },
    });
  });

  it.each<[string, Partial<BillOfMonth>]>([
    ["the server has not named its entry", { payment_date: "2026-11-10" }],
    ["its payment's delete waits on the undo toast", { payment_date: "2026-11-10", transaction_id: "tx-deleted" }],
  ])("shows nothing for a paid month while %s", async (_reason, row) => {
    setPending(["tx-deleted"], true);
    await renderSection({ paid: true, ...row });

    await waitFor(() => expect(api.GET).toHaveBeenCalledWith("/api/months/{month}", expect.anything()));
    expect(screen.queryByText("Só em novembro")).not.toBeOnTheScreen();
    setPending(["tx-deleted"], false);
  });

  it("deletes only this month once on a double tap, closes, and Desfazer brings it back", async () => {
    const put = jest.spyOn(api, "PUT").mockResolvedValue(noContent);
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const { user, onClose } = await renderSection();

    const removeButton = await screen.findByRole("button", { name: "Excluir só de novembro" });
    await user.press(removeButton);
    await user.press(removeButton);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith(...putOf({ amount: null, skipped: true }));
    expect(currentToast()?.message).toBe("Luz saiu de novembro");

    await act(async () => currentToast()?.onUndo?.());

    expect(remove).toHaveBeenCalledWith(...deleteOf);
  });

  it.each([
    [9, true],
    [10, false],
  ])(
    "puts a removed month back with its own amount, and offers Desfazer only before its day, on day %i",
    async (day, undoable) => {
      jest.useFakeTimers({ now: new Date(2026, 10, day, 12) });
      const put = jest.spyOn(api, "PUT").mockResolvedValue(noContent);
      const { user, onClose } = await renderSection({ skipped: true, adjusted: true, amount: "150.00" });

      await user.press(await screen.findByRole("button", { name: "Colocar de volta" }));

      expect(onClose).toHaveBeenCalled();
      expect(put).toHaveBeenCalledWith(...putOf({ amount: "150.00", skipped: false }));
      expect(currentToast()?.message).toBe("Luz voltou para novembro");
      expect(currentToast()?.onUndo !== undefined).toBe(undoable);

      await act(async () => currentToast()?.onUndo?.());

      expect(put).toHaveBeenLastCalledWith(...putOf({ amount: "150.00", skipped: undoable }));
    },
  );

  it("offers no Colocar de volta once the due day has passed", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 11, 12) });
    await renderSection({ skipped: true });

    await screen.findByText("Só em novembro");
    expect(screen.queryByRole("button", { name: "Colocar de volta" })).not.toBeOnTheScreen();
  });

  it("disables the month's buttons while the change is in flight", async () => {
    jest.spyOn(api, "PUT").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderSection();

    await user.press(await screen.findByRole("button", { name: "Excluir só de novembro" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Pagar em outra data ou valor" })).toBeDisabled());
  });

  it("says why when the server refuses, never in its words", async () => {
    jest.spyOn(api, "PUT").mockResolvedValue(refusal);
    const { user } = await renderSection();

    await user.press(await screen.findByRole("button", { name: "Excluir só de novembro" }));

    await waitFor(() =>
      expect(currentToast()).toMatchObject({ message: "Este mês não tem esta conta.", tone: "error" }),
    );
  });

  it.each([
    [false, "Excluir só de novembro", "Não foi possível excluir deste mês. Tente de novo."],
    [true, "Colocar de volta", "Não foi possível colocar de volta. Tente de novo."],
  ])("words a failed change, removed %p", async (skipped, button, message) => {
    jest.useFakeTimers({ now: new Date(2026, 10, 1, 12) });
    jest.spyOn(api, "PUT").mockRejectedValue(new TypeError("Network request failed"));
    jest.spyOn(api, "DELETE").mockRejectedValue(new TypeError("Network request failed"));
    const { user } = await renderSection({ skipped });

    await user.press(await screen.findByRole("button", { name: button }));

    await waitFor(() => expect(currentToast()).toMatchObject({ message, tone: "error" }));
  });

  it("words a failed Desfazer", async () => {
    jest.spyOn(api, "PUT").mockResolvedValue(noContent);
    jest.spyOn(api, "DELETE").mockRejectedValue(new TypeError("Network request failed"));
    const { user } = await renderSection();

    await user.press(await screen.findByRole("button", { name: "Excluir só de novembro" }));
    await act(async () => currentToast()?.onUndo?.());

    await waitFor(() =>
      expect(currentToast()).toMatchObject({
        message: "Não foi possível desfazer. Tente de novo.",
        tone: "error",
      }),
    );
  });
});

describe("MonthAmountById", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    useToastStore.setState({ toast: null });
  });

  it("saves this month's amount as a Decimal string, once, and Desfazer goes back to normal", async () => {
    const put = jest.spyOn(api, "PUT").mockResolvedValue(noContent);
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const { user, onClose } = await renderAmountSheet();

    expect(screen.getByLabelText("R$ 180,00")).toBeOnTheScreen();
    await user.press(screen.getByText("5"));
    const save = screen.getByRole("button", { name: "Salvar para novembro" });
    await user.press(save);
    await user.press(save);

    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith(...putOf({ amount: "1800.05", skipped: false }));
    expect(onClose).toHaveBeenCalled();
    expect(currentToast()?.message).toBe("Valor de novembro ajustado");

    await act(async () => currentToast()?.onUndo?.());

    expect(remove).toHaveBeenCalledWith(...deleteOf);
  });

  it("asks for an amount above zero", async () => {
    const put = jest.spyOn(api, "PUT");
    const { user } = await renderAmountSheet();

    for (let press = 0; press < 5; press += 1) await user.press(screen.getByRole("button", { name: "Apagar" }));
    await user.press(screen.getByRole("button", { name: "Salvar para novembro" }));

    expect(screen.getByText("Informe um valor")).toBeOnTheScreen();
    expect(put).not.toHaveBeenCalled();
  });

  it("goes back to the normal amount from an adjusted month", async () => {
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const { user, onClose } = await renderAmountSheet({ adjusted: true, amount: "150.00" });

    expect(await screen.findByText(/^O normal é R\$\s180,00$/)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Voltar ao valor normal" }));

    expect(remove).toHaveBeenCalledWith(...deleteOf);
    expect(onClose).toHaveBeenCalled();
    expect(currentToast()?.message).toBe("Valor normal de volta");
  });

  it("closes on Fechar", async () => {
    const { user, onClose } = await renderAmountSheet();

    await user.press(screen.getByRole("button", { name: "Fechar" }));

    expect(onClose).toHaveBeenCalled();
  });
});
