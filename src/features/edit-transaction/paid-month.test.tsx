import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";

import { scheduleReplan } from "@/entities/bill/reminder-service";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { TOAST_MS, ToastHost, useToastStore } from "@/shared/ui/undo-toast";

import { EditTransactionSheet } from "./ui";

type PickerProps = { onChange: (event: { type: string }, picked: Date) => void };

const mockPicked = { day: "" };

jest.mock("@react-native-community/datetimepicker", () => {
  const { Pressable } = jest.requireActual<typeof import("react-native")>("react-native");
  const PickerMock = ({ onChange, ...bounds }: PickerProps) => (
    <Pressable
      testID="picker"
      {...bounds}
      onPress={() => onChange({ type: "set" }, new Date(`${mockPicked.day}T12:00:00`))}
    />
  );
  return { __esModule: true, default: PickerMock, DateTimePickerAndroid: { open: jest.fn() } };
});
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

jest.mock("@/entities/bill/reminder-service", () => ({ scheduleReplan: jest.fn() }));

const gas: Schemas["Bill"] = {
  id: "bill-gas",
  category_id: "id-Casa",
  name: "Gás",
  due_day: 4,
  active: false,
  variable: false,
};

const payment: Schemas["Transaction"] = {
  id: "tx-gas",
  amount: "90.00",
  category: {
    id: "id-Casa",
    name: "Casa",
    kind: "bill",
    color: "cat-3",
    icon: "home",
    is_card_group: false,
    is_savings: false,
  },
  date: "2026-12-30",
  kind: "bill",
  recurring_bill_id: "bill-gas",
  bill_month: "2026-12",
};

const january: Schemas["BillOfMonth"] = {
  bill_id: "bill-gas",
  name: "Gás",
  icon: "home",
  color: "cat-3",
  amount: "95.00",
  due_date: "2027-01-04",
  paid: false,
  overdue: false,
  is_card: false,
  variable: false,
  adjusted: false,
  skipped: false,
};

const ok = <Data,>(data: Data) => Promise.resolve({ data, error: undefined, response: new Response() });

const refusal = (status: number, slug: string) => ({
  data: undefined,
  error: { detail: "server words", status, title: "Problem", type: `urn:soldi:error:${slug}` },
  response: new Response(null, { status }),
});

type Server = {
  bills?: Schemas["Bill"][] | "pending" | "failed";
  rows?: Schemas["BillOfMonth"][] | "pending" | "failed";
  faturaTotal?: string;
};

const answer = <Row, Body>(state: Row[] | "pending" | "failed", toBody: (list: Row[]) => Body) => {
  if (state === "pending") return new Promise<never>(() => undefined);
  if (state === "failed") return Promise.resolve(refusal(500, "internal"));
  return ok(toBody(state));
};

const mockGet = ({ bills = [gas], rows = [january], faturaTotal = "90.00" }: Server = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/categories") return ok([payment.category]);
    if (path === "/api/settings") return ok({ opening_date: "2026-10-01" });
    if (path === "/api/bills") return answer(bills, (list) => list);
    if (path === "/api/months/{month}/faturas/{card_id}") return ok({ total: faturaTotal });
    return answer(rows, (list) => ({ bills_of_month: list }));
  });

const openSheet = async (entry = payment) => {
  const patch = jest.spyOn(api, "PATCH").mockReturnValue(ok(entry));
  const onClose = jest.fn();
  await render(
    <>
      <EditTransactionSheet transaction={entry} onClose={onClose} />
      <ToastHost />
    </>,
    { wrapper: createWrapper() },
  );
  const user = userEvent.setup();
  const pick = async (day: string) => {
    mockPicked.day = day;
    await user.press(screen.getByRole("radio", { name: /^Escolher data$|^\d\d\/\d\d$/ }));
    await user.press(screen.getByTestId("picker"));
  };
  const save = async () => {
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    await user.press(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
  };
  const sent = () => patch.mock.calls.at(-1)?.[1];
  return { onClose, user, pick, save, sent };
};

const bodyWith = (fields: Schemas["UpdateTransaction"]) =>
  expect.objectContaining({ body: expect.objectContaining(fields) });

const QUESTION = "Esta conta é de qual mês?";

describe("EditTransactionSheet of a bill payment", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 30, 12) }));
  afterEach(() => {
    useToastStore.setState({ toast: null });
    jest.useRealTimers();
    jest.restoreAllMocks();
    jest.mocked(scheduleReplan).mockClear();
  });

  it("settles January when December's gas moves from 30/12 to 04/01, the day January's is due", async () => {
    mockGet();
    const { pick, save, sent } = await openSheet();
    await pick("2027-01-04");

    expect(await screen.findByLabelText(QUESTION)).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "janeiro" })).toBeChecked();
    await save();

    expect(sent()).toEqual(bodyWith({ date: "2027-01-04", bill_month: "2027-01" }));
  });

  it("plans the reminders again once a payment is saved", async () => {
    mockGet();
    const { save } = await openSheet();
    await save();

    await waitFor(() => expect(scheduleReplan).toHaveBeenCalledTimes(1));
  });

  it("plans the reminders again once a payment is deleted", async () => {
    mockGet();
    jest.spyOn(api, "DELETE").mockReturnValue(ok(undefined));
    const { user } = await openSheet();
    await user.press(await screen.findByRole("button", { name: "Excluir só de dezembro" }));
    expect(scheduleReplan).not.toHaveBeenCalled();
    await act(() => useToastStore.getState().toast?.onExpire?.());

    await waitFor(() => expect(scheduleReplan).toHaveBeenCalledTimes(1));
  });

  it("deletes only the month the conta settles, not the month it was paid, once the toast expires", async () => {
    mockGet();
    const remove = jest.spyOn(api, "DELETE").mockReturnValue(ok(undefined));
    const { user, onClose } = await openSheet({ ...payment, date: "2027-01-04" });
    await user.press(await screen.findByRole("button", { name: "Excluir só de dezembro" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(useToastStore.getState().toast?.message).toBe("Gás saiu de dezembro");
    expect(remove).not.toHaveBeenCalled();
    await act(() => useToastStore.getState().toast?.onExpire?.());

    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith("/api/transactions/{id}", {
      params: { path: { id: "tx-gas" }, query: { scope: "this" } },
    });
  });

  it("sends nothing when Desfazer comes before the toast expires", async () => {
    mockGet();
    const remove = jest.spyOn(api, "DELETE");
    const { user } = await openSheet();
    await user.press(await screen.findByRole("button", { name: "Excluir só de dezembro" }));
    await user.press(await screen.findByRole("button", { name: "Desfazer" }));
    await act(() => jest.advanceTimersByTime(TOAST_MS * 2));

    expect(remove).not.toHaveBeenCalled();
    expect(useToastStore.getState().toast).toBeNull();
  });

  it("says the month delete failed", async () => {
    mockGet();
    jest.spyOn(api, "DELETE").mockResolvedValue(refusal(500, "internal"));
    const { user } = await openSheet();
    await user.press(await screen.findByRole("button", { name: "Excluir só de dezembro" }));
    await act(() => useToastStore.getState().toast?.onExpire?.());

    await waitFor(() =>
      expect(useToastStore.getState().toast).toEqual({
        message: "Não foi possível excluir deste mês. Tente de novo.",
        tone: "error",
      }),
    );
  });

  describe("a fatura's payment", () => {
    const card = { ...gas, closing_day: 28 };

    it.each([
      ["2026-12-30", /^R\$\s90,00 passou para a fatura de janeiro$/],
      ["2026-12-03", /^Pagamento desfeito$/],
    ])("deleted on %s says where the money went", async (today, message) => {
      jest.setSystemTime(new Date(`${today}T12:00:00`));
      mockGet({ bills: [card] });
      const remove = jest.spyOn(api, "DELETE").mockReturnValue(ok(undefined));
      const { user } = await openSheet({ ...payment, date: "2026-12-02" });
      await user.press(await screen.findByRole("button", { name: "Excluir lançamento" }));

      expect(useToastStore.getState().toast?.message).toMatch(message);
      expect(remove).not.toHaveBeenCalled();
      await user.press(await screen.findByRole("button", { name: "Desfazer" }));
      await act(() => jest.advanceTimersByTime(TOAST_MS * 2));
      expect(remove).not.toHaveBeenCalled();
    });

    it("moves no more than the fatura's total when more than it was paid", async () => {
      jest.setSystemTime(new Date("2026-12-30T12:00:00"));
      mockGet({ bills: [card], faturaTotal: "70.00" });
      const { user } = await openSheet({ ...payment, date: "2026-12-02" });
      await user.press(await screen.findByRole("button", { name: "Excluir lançamento" }));

      expect(useToastStore.getState().toast?.message).toMatch(/^R\$\s70,00 passou para a fatura de janeiro$/);
    });

    it("says the delete failed", async () => {
      mockGet({ bills: [card] });
      jest.spyOn(api, "DELETE").mockResolvedValue(refusal(500, "internal"));
      const { user } = await openSheet();
      await user.press(await screen.findByRole("button", { name: "Excluir lançamento" }));
      await act(() => useToastStore.getState().toast?.onExpire?.());

      await waitFor(() =>
        expect(useToastStore.getState().toast).toEqual({
          message: "Não foi possível excluir o lançamento.",
          tone: "error",
        }),
      );
    });
  });

  it("keeps Excluir and its toast for an archived conta", async () => {
    const get = mockGet({ bills: [] });
    const { user } = await openSheet();
    await waitFor(() => expect(get).toHaveBeenCalledWith("/api/bills", expect.anything()));
    await act(() => jest.advanceTimersByTime(0));
    expect(screen.queryByRole("button", { name: /^Excluir só de/ })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Excluir" }));

    expect(useToastStore.getState().toast?.message).toBe("Lançamento excluído");
  });

  it("leaves the reminders alone when the entry pays no bill", async () => {
    mockGet();
    const { save, onClose } = await openSheet({ ...payment, recurring_bill_id: null, bill_month: null });
    await save();

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(scheduleReplan).not.toHaveBeenCalled();
  });

  it("keeps December when the user says so, naming it, and forgets the choice in another month", async () => {
    mockGet({ rows: [january, { ...january, due_date: "2027-02-04" }] });
    const { user, pick, save, sent } = await openSheet();
    await pick("2027-01-04");
    await user.press(await screen.findByRole("radio", { name: "dezembro" }));
    expect(screen.getByText("Paga a conta de dezembro. O dinheiro sai em 04/01/2027.")).toBeOnTheScreen();

    await pick("2027-01-05");
    expect(screen.getByRole("radio", { name: "dezembro" })).toBeChecked();
    await pick("2027-02-04");
    expect(await screen.findByRole("radio", { name: "fevereiro" })).toBeChecked();
    await pick("2027-01-04");
    expect(await screen.findByRole("radio", { name: "janeiro" })).toBeChecked();
    await user.press(screen.getByRole("radio", { name: "dezembro" }));
    await save();

    expect(sent()).toEqual(bodyWith({ date: "2027-01-04", bill_month: "2026-12" }));
  });

  it("clamps the stored month's due day and keeps the stored month on a tie", async () => {
    mockGet({ bills: [{ ...gas, due_day: 31 }], rows: [{ ...january, due_date: "2027-03-31" }] });
    const { pick, save, sent } = await openSheet({ ...payment, date: "2027-02-20", bill_month: "2027-02" });
    await pick("2027-03-15");
    expect(await screen.findByRole("radio", { name: "fevereiro" })).toBeChecked();
    await pick("2027-03-16");
    expect(screen.getByRole("radio", { name: "março" })).toBeChecked();
    await save();

    expect(sent()).toEqual(bodyWith({ bill_month: "2027-03" }));
  });

  it.each([
    ["já paga", { paid: true, payment_date: "2026-12-29" }],
    ["já marcada", { paid: true, payment_date: "2027-01-04" }],
    ["fora do saldo", { skipped: true }],
  ])("disables a month that is %s and sends the stored one", async (reason, state) => {
    mockGet({ rows: [{ ...january, ...state }] });
    const { pick, save, sent } = await openSheet();
    await pick("2027-01-04");

    expect(await screen.findByRole("radio", { name: `janeiro · ${reason}` })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "dezembro" })).toBeChecked();
    await save();

    expect(sent()).toEqual(bodyWith({ bill_month: "2026-12" }));
  });

  it("asks nothing and sends the stored month while the date stays in its month", async () => {
    mockGet();
    const { pick, save, sent } = await openSheet();
    await pick("2026-12-28");
    expect(screen.queryByLabelText(QUESTION)).not.toBeOnTheScreen();
    await save();

    expect(sent()).toEqual(bodyWith({ date: "2026-12-28", bill_month: "2026-12" }));
  });

  it("asks nothing when the date goes back to the stored month or stays in its own", async () => {
    mockGet();
    const { pick, save, sent } = await openSheet({ ...payment, date: "2027-01-03" });
    expect(await screen.findByText("Paga a conta de dezembro. O dinheiro sai em 03/01/2027.")).toBeOnTheScreen();
    await pick("2027-01-04");
    expect(screen.queryByLabelText(QUESTION)).not.toBeOnTheScreen();
    await pick("2026-12-30");
    expect(screen.queryByLabelText(QUESTION)).not.toBeOnTheScreen();
    await save();

    expect(sent()).toEqual(bodyWith({ date: "2026-12-30", bill_month: "2026-12" }));
  });

  it.each<[string, Server]>([
    ["the bills", { bills: "pending" }],
    ["the other month", { rows: "pending" }],
  ])("holds Salvar while it loads %s", async (_what, server) => {
    mockGet(server);
    const { pick } = await openSheet();
    await pick("2027-01-04");

    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  it.each<[string, Server]>([
    ["the bills fail", { bills: "failed" }],
    ["the bill was deleted", { bills: [] }],
    ["the other month fails", { rows: "failed" }],
    ["the other month does not owe it", { rows: [] }],
  ])("asks nothing and sends the stored month when %s", async (_what, server) => {
    mockGet(server);
    const { pick, save, sent } = await openSheet();
    await pick("2027-01-04");
    expect(await screen.findByText("Paga a conta de dezembro. O dinheiro sai em 04/01/2027.")).toBeOnTheScreen();
    expect(screen.queryByLabelText(QUESTION)).not.toBeOnTheScreen();
    await save();

    expect(sent()).toEqual(bodyWith({ date: "2027-01-04", bill_month: "2026-12" }));
  });

  it("words a card's fatura", async () => {
    mockGet({ bills: [{ ...gas, closing_day: 28 }] });
    const { pick } = await openSheet();
    await pick("2027-01-04");

    expect(await screen.findByLabelText("Esta fatura é de qual mês?")).toBeOnTheScreen();
  });

  it("still words a fatura when the bills fail", async () => {
    mockGet({ bills: "failed" });
    const { pick } = await openSheet({ ...payment, category: { ...payment.category, is_card_group: true } });
    await pick("2027-01-04");

    expect(await screen.findByText(/^Paga a fatura de dezembro\./)).toBeOnTheScreen();
  });

  it("bounds the picker by the opening date and 2100", async () => {
    mockGet();
    const { user } = await openSheet();
    await user.press(screen.getByRole("radio", { name: "Escolher data" }));

    expect(screen.getByTestId("picker")).toHaveProp("minimumDate", new Date("2026-10-01T12:00:00"));
    expect(screen.getByTestId("picker")).toHaveProp("maximumDate", new Date("2100-12-31T12:00:00"));
  });

  it.each([
    [409, "bill-already-paid", "A conta de janeiro já está paga."],
    [422, "bill-ended", "Esta conta termina antes de janeiro."],
    [422, "before-opening-date", "Escolha uma data a partir de 01/10/2026."],
    [500, "internal", "Não foi possível salvar. Tente de novo."],
  ])("keeps the sheet and words a %i %s", async (status, slug, message) => {
    mockGet();
    const { onClose, pick, save } = await openSheet();
    jest.spyOn(api, "PATCH").mockResolvedValue(refusal(status, slug));
    await pick("2027-01-04");
    await screen.findByLabelText(QUESTION);
    await save();

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("sends no month and looks up none for an entry that pays no bill", async () => {
    const get = mockGet();
    const { pick, save, sent } = await openSheet({ ...payment, recurring_bill_id: null, bill_month: null });
    await pick("2027-01-04");
    await save();

    expect(screen.queryByLabelText(QUESTION)).not.toBeOnTheScreen();
    expect(sent()).not.toEqual(
      expect.objectContaining({ body: expect.objectContaining({ bill_month: expect.anything() }) }),
    );
    expect(get).not.toHaveBeenCalledWith("/api/months/{month}", expect.anything());
  });
});
