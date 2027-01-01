import { skipToken, useQuery } from "@tanstack/react-query";
import { act, render, renderHook, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { AccessibilityInfo, Alert } from "react-native";

import { usePayBill } from "@/entities/bill/model";
import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { Text } from "@/shared/ui/text";
import { ToastHost, useToastStore } from "@/shared/ui/undo-toast";

import { BillAmount, BillPayPill, PayAmountSheet, PayBillById } from "./ui";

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
jest.mock("expo-router", () => {
  const mockRouter = { push: jest.fn(), replace: jest.fn() };
  const Redirect = ({ href }: { href: unknown }) => {
    mockRouter.replace(href);
    return null;
  };
  return { router: mockRouter, Redirect };
});
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const internetRow: Schemas["BillOfMonth"] = {
  bill_id: "bill-1",
  name: "Internet",
  icon: "wifi",
  color: "cat-3",
  amount: "120.00",
  due_date: "2026-11-10",
  paid: false,
  overdue: false,
  lands_on: "2026-11-10",
  is_card: false,
  variable: false,
  adjusted: false,
  skipped: false,
};

const month: Schemas["MonthView"] = {
  month: "2026-11",
  balance_today: "0.00",
  balance_today_tier: "green",
  projected_balance: "0.00",
  projected_tier: "green",
  bills_of_month: [internetRow],
  days: [],
  savings: { saved: "0.00" },
  totals: { income: "0.00", performance: "0.00", saved: "0.00", spent: "0.00" },
};

const failure = {
  data: undefined,
  error: { detail: "Já paga", status: 409, title: "Conflict", type: "urn:soldi:error:already-paid" },
  response: new Response(null, { status: 409 }),
};

const refusalOf = (slug: string) => ({
  ...failure,
  error: { ...failure.error, type: `urn:soldi:error:${slug}` },
});

const payment: Schemas["Transaction"] = {
  id: "tx-1",
  amount: "120.00",
  date: "2026-11-10",
  kind: "bill",
  category: {
    id: "cat-1",
    name: "Internet",
    kind: "bill",
    color: "cat-3",
    icon: "wifi",
    is_card_group: false,
    is_savings: false,
  },
};

const paidReply = {
  data: payment,
  error: undefined,
  response: new Response(null, { status: 201 }),
};

/** Reads the row back from the month cache, like the list widget will; never refetches, so invalidation settles at once. */
const PillFromCache = () => {
  const view = useQuery<Schemas["MonthView"]>({
    queryKey: ["month", "2026-11"],
    queryFn: skipToken,
  });
  const row = view.data?.bills_of_month[0];
  return row ? <BillPayPill row={row} name="Internet" /> : null;
};

const renderPill = async (row: Partial<Schemas["BillOfMonth"]> = {}, queryClient = createTestQueryClient()) => {
  queryClient.setQueryData(["month", "2026-11"], { ...month, bills_of_month: [{ ...internetRow, ...row }] });
  await render(
    <>
      <PillFromCache />
      <ToastHost />
    </>,
    { wrapper: createWrapper(queryClient) },
  );
  return { user: userEvent.setup() };
};

const noContent = { data: undefined, error: undefined, response: new Response(null, { status: 204 }) };

const beforeDueDay = () => jest.useFakeTimers({ now: new Date(2026, 10, 3, 12) });

describe("BillPayPill", () => {
  afterEach(() => {
    useToastStore.setState({ toast: null });
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("pays a fixed bill with today's date and flips to paid at once", async () => {
    beforeDueDay();
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderPill();

    await user.press(screen.getByRole("button", { name: "Pagar Internet" }));

    expect(screen.getByLabelText("Pago, Internet: desfazer pagamento")).toHaveTextContent("✓ Pago");
    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
      body: { date: "2026-11-03", amount: undefined },
    });
  });

  it("offers a plain Pagar on an unpaid row the server still calls overdue, and pays it on its due date", async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 5, 12) });
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderPill({ overdue: true });

    const pill = screen.getByRole("button", { name: "Pagar Internet" });
    expect(pill).toHaveTextContent("Pagar");
    await user.press(pill);

    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
      body: { date: "2026-11-10", amount: undefined },
    });
  });

  it("sends one request on a double tap", async () => {
    beforeDueDay();
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderPill();
    const pill = screen.getByRole("button", { name: "Pagar Internet" });

    await user.press(pill);
    await user.press(pill);

    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Pago, Internet: desfazer pagamento")).toBeDisabled();
  });

  it.each([
    ["on its day", 10],
    ["after its day", 11],
  ])("reads a settled row as static text %s", async (_when, day) => {
    jest.useFakeTimers({ now: new Date(2026, 10, day, 12) });
    await renderPill({ paid: true, payment_date: "2026-11-10" });

    expect(screen.getByText("✓ Pago")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("undoes a payment made before the due day on tap, back to Pagar", async () => {
    beforeDueDay();
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const { user } = await renderPill({ paid: true, payment_date: "2026-11-03" });

    await user.press(screen.getByRole("button", { name: "Pago, Internet: desfazer pagamento" }));

    expect(await screen.findByRole("button", { name: "Pagar Internet" })).toBeOnTheScreen();
    expect(remove).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
    });
  });

  it("opens the payment instead of undoing it when the due day came with the row on screen", async () => {
    beforeDueDay();
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const { user } = await renderPill({ paid: true, payment_date: "2026-11-03", transaction_id: "tx-net" });
    const pill = screen.getByRole("button", { name: "Pago, Internet: desfazer pagamento" });

    jest.setSystemTime(new Date(2026, 11, 5, 12));
    await user.press(pill);

    expect(remove).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-net", month: "2026-11" },
    });
  });

  it("says so when an undone payment's month, removed before it, does not leave again", async () => {
    beforeDueDay();
    jest.spyOn(api, "POST").mockResolvedValue(paidReply);
    jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const put = jest.spyOn(api, "PUT").mockResolvedValue(failure);
    const queryClient = createTestQueryClient();
    const removedRow = { ...internetRow, bill_id: "bill-removed", skipped: true };
    queryClient.setQueryData(["month", "2026-11"], { ...month, bills_of_month: [removedRow] });
    const pay = await renderHook(() => usePayBill(), { wrapper: createWrapper(queryClient) });
    await act(() => pay.result.current.mutateAsync({ billId: "bill-removed", month: "2026-11", date: "2026-11-03" }));
    const paidRow = { bill_id: "bill-removed", paid: true, payment_date: "2026-11-03" };
    const { user } = await renderPill(paidRow, queryClient);

    await user.press(screen.getByRole("button", { name: "Pago, Internet: desfazer pagamento" }));

    expect(await screen.findByText("Não foi possível excluir deste mês. Tente de novo.")).toBeOnTheScreen();
    expect(put).toHaveBeenCalledWith("/api/bills/{id}/months/{month}", {
      params: { path: { id: "bill-removed", month: "2026-11" } },
      body: { amount: null, skipped: true },
    });
  });

  it("shows a payment dated ahead as a clock alone, named with its day, and undoes the row's own month", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
    const remove = jest.spyOn(api, "DELETE").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderPill({ paid: true, payment_date: "2026-12-04" });

    const pill = screen.getByRole("button", { name: "Desfazer pagamento marcado para 04/12, Internet" });
    expect(pill).toHaveTextContent("");
    expect(pill).toHaveProp("hitSlop", 6);
    await user.press(pill);

    expect(remove).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
    });
  });

  it("books an undone payment again on its own date and amount, in the row's month", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
    jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const post = jest.spyOn(api, "POST").mockResolvedValue(failure);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { user } = await renderPill({ paid: true, payment_date: "2026-12-04", amount: "118.30" });

    await user.press(screen.getByRole("button", { name: "Desfazer pagamento marcado para 04/12, Internet" }));
    expect(await screen.findByText("Pagamento desfeito")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Desfazer" }));

    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
      body: { date: "2026-12-04", amount: "118.30" },
    });
    await waitFor(() => expect(alert).toHaveBeenCalled());
  });

  it("names the month when the server says it is already paid", async () => {
    jest.spyOn(api, "POST").mockResolvedValue(refusalOf("bill-already-paid"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { user } = await renderPill();

    await user.press(screen.getByRole("button", { name: "Pagar Internet" }));

    await waitFor(() => expect(alert).toHaveBeenCalledWith("A conta de novembro já está paga."));
  });

  it("opens the amount sheet route for a variable bill instead of paying", async () => {
    const post = jest.spyOn(api, "POST");
    const { user } = await renderPill({ variable: true });

    await user.press(screen.getByRole("button", { name: "Pagar Internet" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: "bill-1", month: "2026-11" },
    });
    expect(post).not.toHaveBeenCalled();
  });

  it("draws a low, wide pill and keeps a 44 pt target through its hit slop", async () => {
    beforeDueDay();
    await renderPill({ paid: true });

    const pill = screen.getByRole("button", { name: "Pago, Internet: desfazer pagamento" });
    expect(pill).toHaveProp("className", expect.stringContaining("h-8"));
    expect(pill).toHaveProp("className", expect.stringContaining("px-4"));
    expect(pill).toHaveProp("hitSlop", 6);
  });

  it("rolls back and alerts a fixed text when paying fails", async () => {
    jest.spyOn(api, "POST").mockResolvedValue(failure);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { user } = await renderPill();

    await user.press(screen.getByRole("button", { name: "Pagar Internet" }));

    await waitFor(() => expect(alert).toHaveBeenCalledWith("Não foi possível atualizar o pagamento. Tente de novo."));
    expect(screen.getByRole("button", { name: "Pagar Internet" })).toBeOnTheScreen();
  });

  it("rolls back and alerts when unpaying fails", async () => {
    beforeDueDay();
    jest.spyOn(api, "DELETE").mockResolvedValue(failure);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { user } = await renderPill({ paid: true });

    await user.press(screen.getByRole("button", { name: "Pago, Internet: desfazer pagamento" }));

    await waitFor(() => expect(alert).toHaveBeenCalledWith("Não foi possível atualizar o pagamento. Tente de novo."));
    expect(screen.getByRole("button", { name: "Pago, Internet: desfazer pagamento" })).toBeOnTheScreen();
  });

  it("draws nothing for a removed month", async () => {
    await renderPill({ skipped: true });

    expect(screen.queryByText(/./)).toBeNull();
  });
});

describe("BillAmount", () => {
  const renderAmount = async (row: Partial<Schemas["BillOfMonth"]>) => {
    await render(
      <BillAmount row={{ ...internetRow, ...row }} name="Internet">
        <Text>R$ 120,00</Text>
      </BillAmount>,
    );
    return userEvent.setup();
  };

  it.each([{ variable: false }, { variable: true }, { is_card: true }])(
    "opens the payment of a settled row, %p",
    async (kind) => {
      const user = await renderAmount({ ...kind, paid: true, payment_date: "2026-12-04", transaction_id: "tx-1" });

      const amount = screen.getByRole("button", { name: /^R\$\s120,00: ajustar valor pago de Internet$/ });
      expect(amount).toHaveProp("className", expect.stringContaining("min-h-11"));
      await user.press(amount);

      expect(router.push).toHaveBeenLastCalledWith({
        pathname: "/transaction/[id]",
        params: { id: "tx-1", month: "2026-12" },
      });
    },
  );

  it("opens the pay sheet of a removed month", async () => {
    const user = await renderAmount({ skipped: true });

    await user.press(screen.getByRole("button", { name: "Abrir Internet de novembro" }));

    expect(router.push).toHaveBeenLastCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: "bill-1", month: "2026-11" },
    });
  });

  it.each([
    ["is unpaid", {}],
    ["has no named payment yet", { paid: true }],
    ["is a removed fatura", { skipped: true, is_card: true }],
    ["waits on its payment's delete", { skipped: true, transaction_id: "tx-1" }],
  ])("is plain text when the row %s", async (_reason, row) => {
    await renderAmount(row);

    expect(screen.getByText("R$ 120,00")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

const variableRow: Schemas["BillOfMonth"] = { ...internetRow, name: "Luz", amount: "85.40", variable: true };

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

/** Each month answers with its own rows; a month set to `null` never answers, an `Error` fails. */
const mockGet = (months: Record<string, Schemas["BillOfMonth"][] | Error | null> = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path, options) => {
    if (path === "/api/settings") return ok({ opening_date: "2026-10-01" });
    if (path === "/api/bills") return ok([]);
    const asked = (options as { params: { path: { month: string } } }).params.path.month;
    const rows = asked in months ? months[asked] : [];
    if (rows === null) return new Promise(() => undefined);
    return rows instanceof Error ? Promise.reject(rows) : ok({ ...month, month: asked, bills_of_month: rows });
  });

const renderSheet = async () => {
  const onClose = jest.fn();
  await render(<PayAmountSheet row={variableRow} onClose={onClose} />, { wrapper: createWrapper() });
  return { onClose, user: userEvent.setup() };
};

describe("PayAmountSheet", () => {
  beforeEach(() => mockGet());
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("prefills the estimate and pays the typed amount as a Decimal string", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
    const post = jest.spyOn(api, "POST").mockResolvedValue(paidReply);
    const { user, onClose } = await renderSheet();

    expect(screen.getByText("Pagar Luz")).toBeOnTheScreen();
    expect(screen.getByLabelText("R$ 85,40")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Apagar" }));
    await user.press(screen.getByRole("button", { name: "Apagar" }));
    await user.press(screen.getByText("9"));
    await user.press(screen.getByText("1"));
    await user.press(screen.getByRole("button", { name: "Pagar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
      body: { date: "2026-11-15", amount: "85.91" },
    });
  });

  it("asks for an amount above zero", async () => {
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    const erase = screen.getByRole("button", { name: "Apagar" });
    await user.press(erase);
    await user.press(erase);
    await user.press(erase);
    await user.press(erase);
    await user.press(screen.getByRole("button", { name: "Pagar" }));

    expect(screen.getByText("Informe um valor")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("sends one request on a double tap", async () => {
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderSheet();
    const pay = screen.getByRole("button", { name: "Pagar" });

    await user.press(pay);
    await user.press(pay);

    expect(post).toHaveBeenCalledTimes(1);
  });

  it("keeps the sheet open with a fixed text when paying fails", async () => {
    jest.spyOn(api, "POST").mockResolvedValue(failure);
    const { user, onClose } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Pagar" }));

    expect(await screen.findByText("Não foi possível atualizar o pagamento. Tente de novo.")).toBeOnTheScreen();
    expect(screen.queryByText("Já paga")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says the bill is already paid this month when the server refuses so", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({
      ...failure,
      error: { ...failure.error, type: "urn:soldi:error:bill-already-paid" },
    });
    const { user } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Pagar" }));

    expect(await screen.findByText("A conta de novembro já está paga.")).toBeOnTheScreen();
  });

  it.each([
    ["bill-ended", "Esta conta termina antes de novembro."],
    ["before-opening-date", "Escolha uma data a partir de 01/10/2026."],
  ])("words %s and keeps the sheet", async (slug, copy) => {
    jest.spyOn(api, "POST").mockResolvedValue(refusalOf(slug));
    const { user, onClose } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Pagar" }));

    expect(await screen.findByText(copy)).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes on Fechar", async () => {
    const { user, onClose } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Fechar" }));

    expect(onClose).toHaveBeenCalled();
  });
});

describe("PayAmountSheet on another date", () => {
  const december: Schemas["BillOfMonth"] = { ...internetRow, name: "Gás", amount: "90.00", due_date: "2026-12-28" };
  const january: Schemas["BillOfMonth"] = { ...december, amount: "95.00", due_date: "2027-01-28" };

  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 30, 12) }));
  afterEach(() => {
    useToastStore.setState({ toast: null });
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const openSheet = async (row = december) => {
    const onClose = jest.fn();
    await render(
      <>
        <PayAmountSheet row={row} onClose={onClose} />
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
    return { onClose, user, pick };
  };

  it("announces the date's own month only while the question is on screen", async () => {
    mockGet({ "2027-01": [january] });
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    const { user, pick } = await openSheet();
    expect(announce).not.toHaveBeenCalled();

    await pick("2027-01-04");
    await user.press(await screen.findByRole("radio", { name: "janeiro" }));

    expect(announce).toHaveBeenLastCalledWith("Paga a conta de janeiro. O dinheiro sai em 04/01/2027.");
  });

  it("bounds the picker by the opening date and 2100", async () => {
    mockGet();
    const { user } = await openSheet();
    await user.press(screen.getByRole("radio", { name: "Escolher data" }));

    expect(screen.getByTestId("picker")).toHaveProp("minimumDate", new Date("2026-10-01T12:00:00"));
    expect(screen.getByTestId("picker")).toHaveProp("maximumDate", new Date("2100-12-31T12:00:00"));
    expect(screen.getByRole("radio", { name: "Ontem" })).toBeOnTheScreen();
    expect(screen.getByText("Quando pagou?")).toBeOnTheScreen();
  });

  it("asks the month for a date in a later month it also owes, and pays the row's own by default", async () => {
    mockGet({ "2027-01": [december, january] });
    const post = jest.spyOn(api, "POST").mockResolvedValue(paidReply);
    const { user, pick, onClose } = await openSheet();
    await pick("2027-01-04");

    expect(await screen.findByLabelText("Esta conta é de qual mês?")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "dezembro" })).toBeChecked();
    expect(screen.getByText("Quando vai pagar?")).toBeOnTheScreen();
    expect(screen.getByText("Paga a conta de dezembro. O dinheiro sai em 04/01/2027.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Marcar para 04/01" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-12" } },
      body: { date: "2027-01-04", amount: "90.00" },
    });
    expect(screen.getByText("Gás de dezembro marcada para 04/01")).toBeOnTheScreen();
  });

  it("pays the other month with its amount, and Desfazer removes that month's payment", async () => {
    mockGet({ "2027-01": [january] });
    const post = jest.spyOn(api, "POST").mockResolvedValue(paidReply);
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(failure);
    const { user, pick } = await openSheet();
    await pick("2027-01-04");
    await user.press(await screen.findByRole("radio", { name: "janeiro" }));

    expect(screen.getByLabelText("R$ 95,00")).toBeOnTheScreen();
    expect(screen.queryByText(/^Paga a conta/)).not.toBeOnTheScreen();
    await user.press(screen.getByTestId("pay-amount-submit"));

    expect(await screen.findByText("Gás de janeiro marcada para 04/01")).toBeOnTheScreen();
    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2027-01" } },
      body: { date: "2027-01-04", amount: "95.00" },
    });
    await user.press(screen.getByRole("button", { name: "Desfazer" }));
    expect(remove).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2027-01" } },
    });
    expect(await screen.findByText("Não foi possível atualizar o pagamento. Tente de novo.")).toBeOnTheScreen();
  });

  it.each([
    ["the payment lands", paidReply, "Gás de dezembro marcada para 04/01"],
    ["the payment fails", refusalOf("bill-already-paid"), "A conta de dezembro já está paga."],
  ])("still says so when the sheet was closed before %s", async (_case, reply, message) => {
    mockGet();
    let answer: (value: typeof reply) => void = () => undefined;
    jest.spyOn(api, "POST").mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const onClose = jest.fn();
    const Screen = ({ open }: { open: boolean }) => (
      <>
        {open ? <PayAmountSheet row={december} onClose={onClose} /> : null}
        <ToastHost />
      </>
    );
    const { rerender } = await render(<Screen open />, { wrapper: createWrapper() });
    const user = userEvent.setup();
    mockPicked.day = "2027-01-04";
    await user.press(screen.getByRole("radio", { name: "Escolher data" }));
    await user.press(screen.getByTestId("picker"));
    await waitFor(() => expect(screen.getByTestId("pay-amount-submit")).toBeEnabled());
    await user.press(screen.getByTestId("pay-amount-submit"));
    await rerender(<Screen open={false} />);
    answer(reply);

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps the chosen month and its amount while the payment is in flight", async () => {
    mockGet({ "2027-01": [january] });
    jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user, pick } = await openSheet();
    await pick("2027-01-04");
    await user.press(await screen.findByRole("radio", { name: "janeiro" }));
    await user.press(screen.getByTestId("pay-amount-submit"));

    await waitFor(() => expect(screen.getByTestId("pay-amount-submit")).toBeDisabled());
    expect(screen.getByRole("radio", { name: "janeiro" })).toBeChecked();
    expect(screen.getByLabelText("R$ 95,00")).toBeOnTheScreen();
  });

  it("keeps a typed amount when the month changes", async () => {
    mockGet({ "2027-01": [january] });
    const { user, pick } = await openSheet();
    await user.press(screen.getByRole("button", { name: "Apagar" }));
    await pick("2027-01-04");
    await user.press(await screen.findByRole("radio", { name: "janeiro" }));

    expect(screen.getByLabelText("R$ 9,00")).toBeOnTheScreen();
  });

  it.each([
    [{ paid: true, payment_date: "2026-12-29" }, "janeiro · já paga"],
    [{ paid: true, payment_date: "2027-01-02" }, "janeiro · já marcada"],
    [{ skipped: true }, "janeiro · fora do saldo"],
  ])("disables a month that owes nothing, %p", async (settled, label) => {
    mockGet({ "2027-01": [{ ...january, ...settled }] });
    const { pick } = await openSheet();
    await pick("2027-01-04");

    expect(await screen.findByRole("radio", { name: label })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "dezembro" })).toBeChecked();
  });

  it.each([["2026-12-29"], ["2026-11-20"]])("asks nothing for %s, in the same or an earlier month", async (day) => {
    mockGet({ "2026-11": [{ ...december, due_date: "2026-11-28" }] });
    const { pick } = await openSheet();
    await pick(day);

    expect(screen.queryByLabelText("Esta conta é de qual mês?")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pagar" })).toBeEnabled();
  });

  it("asks nothing when the later month does not owe it", async () => {
    mockGet({ "2027-01": [december] });
    const { pick } = await openSheet();
    await pick("2027-01-04");

    expect(await screen.findByText("Paga a conta de dezembro. O dinheiro sai em 04/01/2027.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Esta conta é de qual mês?")).not.toBeOnTheScreen();
  });

  it("waits for the other month", async () => {
    mockGet({ "2027-01": null });
    const { pick } = await openSheet();
    await pick("2027-01-04");

    expect(screen.getByTestId("pay-amount-submit")).toBeDisabled();
    expect(screen.queryByText(/^Paga a conta/)).not.toBeOnTheScreen();
  });

  it("pays the row's month, named by the helper, when the other month fails to load", async () => {
    mockGet({ "2027-01": new TypeError("Network request failed") });
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user, pick } = await openSheet();
    await pick("2027-01-04");

    expect(await screen.findByText("Paga a conta de dezembro. O dinheiro sai em 04/01/2027.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Esta conta é de qual mês?")).not.toBeOnTheScreen();
    await user.press(screen.getByTestId("pay-amount-submit"));
    expect(post).toHaveBeenCalledWith(
      "/api/bills/{id}/pay",
      expect.objectContaining({ params: { path: { id: "bill-1" }, query: { month: "2026-12" } } }),
    );
  });

  it("words a fatura, with the other fatura's total", async () => {
    const card = { ...december, name: "Nubank", is_card: true };
    mockGet({ "2027-01": [{ ...january, is_card: true, amount: "310.00" }] });
    jest.spyOn(api, "POST").mockResolvedValue(paidReply);
    const { user, pick } = await openSheet(card);
    expect(screen.getByText("Pagar fatura")).toBeOnTheScreen();
    await pick("2027-01-04");

    expect(await screen.findByLabelText("Esta fatura é de qual mês?")).toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "janeiro" }));
    expect(screen.getByLabelText("R$ 310,00")).toBeOnTheScreen();
    await user.press(screen.getByTestId("pay-amount-submit"));
    expect(await screen.findByText("Fatura marcada para 04/01")).toBeOnTheScreen();
  });
});

describe("PayAmountSheet on one month", () => {
  const rent: Schemas["BillOfMonth"] = { ...internetRow, name: "Aluguel", amount: "900.00", due_date: "2026-12-10" };
  const january = { ...rent, due_date: "2027-01-10" };
  const removedRent = { ...rent, skipped: true, lands_on: null };
  const monthRequest = (body: Schemas["SetBillMonth"]) => [
    "/api/bills/{id}/months/{month}",
    { params: { path: { id: "bill-1", month: "2026-12" } }, body },
  ];
  const currentToast = () => useToastStore.getState().toast;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2027, 0, 5, 12) });
    mockGet({ "2027-01": [january] });
  });
  afterEach(() => {
    useToastStore.setState({ toast: null });
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const openMonth = async (row: Schemas["BillOfMonth"]) => {
    const onClose = jest.fn();
    await render(<PayAmountSheet row={row} onClose={onClose} />, { wrapper: createWrapper() });
    return { onClose, user: userEvent.setup() };
  };

  it("deletes the conta from its month once, closes, and Desfazer restores the month's own amount", async () => {
    const put = jest.spyOn(api, "PUT").mockResolvedValue(noContent);
    const { user, onClose } = await openMonth({ ...rent, adjusted: true, amount: "850.00" });

    const removeButton = screen.getByRole("button", { name: "Excluir só de dezembro" });
    await user.press(removeButton);
    await user.press(removeButton);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith(...monthRequest({ amount: "850.00", skipped: true }));
    expect(currentToast()?.message).toBe("Aluguel saiu de dezembro");

    await act(async () => currentToast()?.onUndo?.());

    expect(put).toHaveBeenLastCalledWith(...monthRequest({ amount: "850.00", skipped: false }));
  });

  it("names the parcela that left the month", async () => {
    jest.spyOn(api, "PUT").mockResolvedValue(noContent);
    const { user } = await openMonth({ ...rent, installment: 3, installments: 10 });

    await user.press(screen.getByRole("button", { name: "Excluir só de dezembro" }));

    expect(currentToast()?.message).toBe("Parcela 3 saiu de dezembro");
  });

  it("opens Editar conta on the same month", async () => {
    const { user } = await openMonth(rent);

    await user.press(screen.getByRole("button", { name: "Editar conta" }));

    expect(router.replace).toHaveBeenCalledWith({
      pathname: "/bills/[id]/edit",
      params: { id: "bill-1", month: "2026-12" },
    });
  });

  it("keeps a fatura to Pagar only", async () => {
    await openMonth({ ...rent, is_card: true });

    expect(screen.getByRole("button", { name: "Pagar" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Excluir só de/ })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Editar conta" })).not.toBeOnTheScreen();
  });

  it("pays a removed past month today, for the deleted month, with nothing to ask", async () => {
    const post = jest.spyOn(api, "POST").mockResolvedValue(paidReply);
    const { user, onClose } = await openMonth(removedRent);

    expect(screen.getByRole("header", { name: "Aluguel · dezembro" })).toBeOnTheScreen();
    expect(screen.getByText("Fora do saldo de dezembro.")).toBeOnTheScreen();
    expect(screen.getByText("Quando pagou?")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Hoje" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Editar conta" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Colocar de volta" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Excluir só de/ })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Esta conta é de qual mês?")).not.toBeOnTheScreen();
    const pay = screen.getByRole("button", { name: "Pagar" });
    await user.press(pay);
    await user.press(pay);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-12" } },
      body: { date: "2027-01-05", amount: "900.00" },
    });
  });

  it.each([
    [10, true],
    [11, false],
  ])("offers Colocar de volta until the due day, on day %i", async (day, offered) => {
    jest.setSystemTime(new Date(2026, 11, day, 12));
    await openMonth(removedRent);

    expect(screen.queryAllByRole("button", { name: "Colocar de volta" })).toHaveLength(offered ? 1 : 0);
  });

  it("puts a removed conta back and closes", async () => {
    jest.setSystemTime(new Date(2026, 11, 2, 12));
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const { user, onClose } = await openMonth(removedRent);

    await user.press(screen.getByRole("button", { name: "Colocar de volta" }));

    expect(onClose).toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith("/api/bills/{id}/months/{month}", {
      params: { path: { id: "bill-1", month: "2026-12" } },
    });
    expect(currentToast()?.message).toBe("Aluguel voltou para dezembro");
  });

  it("removes the conta again when its scheduled payment is undone", async () => {
    jest.spyOn(api, "POST").mockResolvedValue(paidReply);
    const unpay = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const put = jest.spyOn(api, "PUT").mockResolvedValue(noContent);
    mockGet({ "2026-12": [removedRent], "2027-01": [january] });
    const { user } = await openMonth(removedRent);
    mockPicked.day = "2027-01-08";
    await user.press(screen.getByRole("radio", { name: "Escolher data" }));
    await user.press(screen.getByTestId("picker"));
    await user.press(screen.getByRole("button", { name: "Marcar para 08/01" }));
    await waitFor(() => expect(currentToast()?.message).toBe("Aluguel de dezembro marcada para 08/01"));

    await act(async () => currentToast()?.onUndo?.());

    await waitFor(() => expect(put).toHaveBeenCalledWith(...monthRequest({ amount: null, skipped: true })));
    expect(unpay).toHaveBeenCalledWith("/api/bills/{id}/pay", expect.anything());
  });

  it("disables the month's buttons while paying", async () => {
    jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await openMonth(rent);

    await user.press(screen.getByRole("button", { name: "Pagar" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Excluir só de dezembro" })).toBeDisabled());
    expect(screen.getByRole("button", { name: "Editar conta" })).toBeDisabled();
  });

  it("disables Pagar while the month is being deleted", async () => {
    jest.spyOn(api, "PUT").mockReturnValue(new Promise(() => undefined));
    const { user } = await openMonth(rent);

    await user.press(screen.getByRole("button", { name: "Excluir só de dezembro" }));

    await waitFor(() => expect(screen.getByTestId("pay-amount-submit")).toBeDisabled());
  });
});

describe("PayBillById", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 1, 12) });
    jest.mocked(router.replace).mockClear();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const renderById = async (row: Partial<Schemas["BillOfMonth"]>) => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["month", "2026-11"], { ...month, bills_of_month: [{ ...internetRow, ...row }] });
    await render(<PayBillById billId="bill-1" month="2026-11" onClose={jest.fn()} />, {
      wrapper: createWrapper(queryClient),
    });
  };

  it("asks another amount for a fixed bill too", async () => {
    await renderById({});

    expect(screen.getByText("Pagar Internet")).toBeOnTheScreen();
    expect(screen.getByLabelText("R$ 120,00")).toBeOnTheScreen();
  });

  it("closes once paid, though the paid row has left the month's unpaid rows", async () => {
    let answer: (reply: typeof paidReply) => void = () => undefined;
    jest.spyOn(api, "POST").mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["month", "2026-11"], month);
    const onClose = jest.fn();
    await render(<PayBillById billId="bill-1" month="2026-11" onClose={onClose} />, {
      wrapper: createWrapper(queryClient),
    });

    await userEvent.setup().press(screen.getByRole("button", { name: "Pagar" }));
    await waitFor(() =>
      expect(queryClient.getQueryData<Schemas["MonthView"]>(["month", "2026-11"])?.bills_of_month[0].paid).toBe(true),
    );
    await act(async () => answer(paidReply));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.queryByText("Conta não encontrada")).not.toBeOnTheScreen();
  });

  it("opens a removed conta", async () => {
    await renderById({ skipped: true });

    expect(screen.getByText("Internet · novembro")).toBeOnTheScreen();
  });

  const answerMonth = (rows: Schemas["BillOfMonth"][]) =>
    jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: { ...month, bills_of_month: rows }, error: undefined, response: new Response() });

  const settledRow = { ...internetRow, paid: true, payment_date: "2026-11-10", transaction_id: "tx-net" };

  it("goes to the payment of a conta already settled", async () => {
    answerMonth([settledRow]);
    await renderById(settledRow);

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: "/transaction/[id]",
        params: { id: "tx-net", month: "2026-11" },
      }),
    );
    expect(screen.queryByText("Conta não encontrada")).not.toBeOnTheScreen();
  });

  it("reads the month again before paying a conta whose day has come", async () => {
    jest.setSystemTime(new Date(2026, 11, 5, 12));
    answerMonth([settledRow]);
    await renderById({});

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(screen.queryByTestId("pay-amount-submit")).not.toBeOnTheScreen();
  });

  it.each([
    ["the month has no such conta", []],
    ["the paid row names no entry yet", [{ ...settledRow, transaction_id: null }]],
  ])("goes to the bills list when %s", async (_why, rows) => {
    answerMonth(rows);
    await render(<PayBillById billId="bill-1" month="2026-11" onClose={jest.fn()} />, { wrapper: createWrapper() });

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/bills"));
    expect(screen.queryByTestId("pay-amount-submit")).not.toBeOnTheScreen();
  });

  it("goes to the card's fatura when the fatura was removed", async () => {
    answerMonth([{ ...internetRow, skipped: true, is_card: true }]);
    await render(<PayBillById billId="bill-1" month="2026-11" onClose={jest.fn()} />, { wrapper: createWrapper() });

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: "/cards/[id]",
        params: { id: "bill-1", month: "2026-11" },
      }),
    );
  });
});
