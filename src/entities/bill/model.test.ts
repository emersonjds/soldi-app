import { act, renderHook, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { setPending } from "@/shared/ui/undo-toast";

import {
  isScheduled,
  isSettled,
  payDateOf,
  rowCaption,
  useBills,
  useCards,
  useCreateBill,
  useDeleteBill,
  useFatura,
  usePayBill,
  useSetBillMonth,
  useUnpayBill,
  useUpdateBill,
} from "./model";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const internet: Schemas["Bill"] = {
  id: "bill-1",
  category_id: "cat-1",
  name: "Internet",
  amount: "120.00",
  due_day: 10,
  active: true,
  variable: false,
};

const card: Schemas["Bill"] = { ...internet, id: "bill-2", name: "Porto", closing_day: 3 };

const internetRow: Schemas["BillOfMonth"] = {
  bill_id: "bill-1",
  name: "Internet",
  icon: "wifi",
  color: "blue",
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

const otherRow: Schemas["BillOfMonth"] = { ...internetRow, bill_id: "bill-3", name: "Luz" };

const month: Schemas["MonthView"] = {
  month: "2026-11",
  balance_today: "0.00",
  balance_today_tier: "green",
  projected_balance: "0.00",
  projected_tier: "green",
  bills_of_month: [internetRow, otherRow],
  days: [],
  savings: { saved: "0.00" },
  totals: { income: "0.00", performance: "0.00", saved: "0.00", spent: "0.00" },
};

const conflict = {
  data: undefined,
  error: { detail: "Já paga", status: 409, title: "Conflict", type: "urn:soldi:error:already-paid" },
  response: new Response(null, { status: 409 }),
};

// Same bill, next month: pay and unpay of 2026-11 must leave it alone.
const decemberRow: Schemas["BillOfMonth"] = {
  ...internetRow,
  due_date: "2026-12-10",
  lands_on: "2026-12-10",
  paid: true,
  transaction_id: "tx-2",
};

const december: Schemas["MonthView"] = { ...month, month: "2026-12", bills_of_month: [decemberRow] };

const seededClient = () => {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["month", "2026-11"], month);
  queryClient.setQueryData(["month", "2026-12"], december);
  return queryClient;
};

const rowsOf = (queryClient: ReturnType<typeof createTestQueryClient>, monthKey = "2026-11") =>
  queryClient.getQueryData<Schemas["MonthView"]>(["month", monthKey])?.bills_of_month;

const payment: Schemas["Transaction"] = {
  id: "tx-1",
  amount: "130.50",
  date: "2026-11-15",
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

describe("payDateOf", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 5, 12) }));
  afterEach(() => jest.useRealTimers());

  it("dates an unpaid row carried from an earlier month on its due date", () => {
    expect(payDateOf(internetRow)).toBe("2026-11-10");
  });

  it("dates a row of a later month on its due date", () => {
    expect(payDateOf({ ...internetRow, due_date: "2027-01-10" })).toBe("2027-01-10");
  });

  it("dates a row of the current month today", () => {
    expect(payDateOf({ ...internetRow, due_date: "2026-12-20" })).toBe("2026-12-05");
  });
});

describe("isScheduled and isSettled", () => {
  const paid = { ...internetRow, paid: true };

  it("is scheduled only while a payment's date is after today", () => {
    expect(isScheduled({ ...paid, payment_date: "2027-01-04" }, "2027-01-03")).toBe(true);
    expect(isScheduled({ ...paid, payment_date: "2027-01-04" }, "2027-01-04")).toBe(false);
    expect(isScheduled(paid, "2027-01-03")).toBe(false);
    expect(isScheduled({ ...internetRow, payment_date: "2027-01-04" }, "2027-01-03")).toBe(false);
  });

  it("settles a paid row once its date arrives", () => {
    expect(isSettled({ ...paid, payment_date: "2027-01-04" }, "2027-01-03")).toBe(false);
    expect(isSettled({ ...paid, payment_date: "2027-01-04" }, "2027-01-04")).toBe(true);
    expect(isSettled(internetRow, "2027-01-04")).toBe(false);
  });
});

describe("rowCaption", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 12, 12) }));
  afterEach(() => jest.useRealTimers());

  it.each<[string, Partial<Schemas["BillOfMonth"]>]>([
    ["Dia 20 · entra sozinha", { due_date: "2026-11-20" }],
    ["Dia 20 · entra sozinha · valor variável", { due_date: "2026-11-20", variable: true }],
    ["Dia 10 · entra sozinha", { overdue: true }],
    ["Pago dia 3", { due_date: "2026-11-20", paid: true, payment_date: "2026-11-03" }],
    ["Pago dia 10", { paid: true, payment_date: "2026-11-10" }],
    ["Pago dia 10 · valor variável", { paid: true, variable: true }],
    ["Paga em 02/11", { due_date: "2026-10-10", paid: true, payment_date: "2026-11-02" }],
    ["Marcada para 15/11", { paid: true, payment_date: "2026-11-15" }],
    ["Fora do saldo de novembro", { skipped: true, variable: true }],
    ["Parcela 3/10 · fora do saldo", { skipped: true, installment: 3, installments: 10 }],
  ])("reads %s", (caption, row) => {
    expect(rowCaption({ ...internetRow, ...row }, "2026-11")).toBe(caption);
  });
});

describe("useBills", () => {
  afterEach(() => jest.restoreAllMocks());

  it("loads paused bills too and drops cards", async () => {
    const get = jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: [internet, card], error: undefined, response: new Response() });

    const { result } = await renderHook(() => useBills(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toEqual([internet]));
    expect(get).toHaveBeenCalledWith("/api/bills", { params: { query: { include_inactive: true } } });
  });

  it("leaves out a bill whose delete waits on its undo toast", async () => {
    jest.spyOn(api, "GET").mockResolvedValue({ data: [internet], error: undefined, response: new Response() });
    setPending(["bill-1"], true);

    const { result } = await renderHook(() => useBills(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toEqual([]));
    setPending(["bill-1"], false);
  });
});

describe("useCards", () => {
  afterEach(() => jest.restoreAllMocks());

  it("keeps only the bills with a closing day", async () => {
    jest.spyOn(api, "GET").mockResolvedValue({ data: [internet, card], error: undefined, response: new Response() });

    const { result } = await renderHook(() => useCards(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toEqual([card]));
  });
});

const fatura: Schemas["CardFatura"] = {
  month: "2026-11",
  total: "312.40",
  carried: "0.00",
  paid: "0.00",
  entries: [],
  ahead: [],
};

describe("useFatura", () => {
  afterEach(() => jest.restoreAllMocks());

  it("reads the card's fatura of the month under the month's key", async () => {
    const get = jest.spyOn(api, "GET").mockResolvedValue({ data: fatura, error: undefined, response: new Response() });
    const queryClient = createTestQueryClient();

    const { result } = await renderHook(() => useFatura("2026-11", "bill-2"), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.data).toEqual(fatura));
    expect(get).toHaveBeenCalledWith("/api/months/{month}/faturas/{card_id}", {
      params: { path: { month: "2026-11", card_id: "bill-2" } },
    });
    expect(queryClient.getQueryData(["month", "2026-11", "fatura", "bill-2"])).toEqual(fatura);
  });
});

describe("useCreateBill / useUpdateBill", () => {
  afterEach(() => jest.restoreAllMocks());

  it("posts the new bill and refreshes bills, months, transactions, the forecast, reports and cofrinhos", async () => {
    const queryClient = createTestQueryClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: internet, error: undefined, response: new Response(null, { status: 201 }) });
    const body = { name: "Internet", amount: "120.00", due_day: 10, category_id: "cat-1", variable: false };

    const { result } = await renderHook(() => useCreateBill(), { wrapper: createWrapper(queryClient) });
    await act(() => result.current.mutateAsync(body));

    expect(post).toHaveBeenCalledWith("/api/bills", { body });
    for (const key of ["bills", "month", "transactions", "transaction-count", "forecast", "report", "cofrinhos"])
      expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
  });

  it("deletes a bill and refreshes what it touched", async () => {
    const queryClient = createTestQueryClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const remove = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });

    const { result } = await renderHook(() => useDeleteBill(), { wrapper: createWrapper(queryClient) });
    await act(() => result.current.mutateAsync("bill-2"));

    expect(remove).toHaveBeenCalledWith("/api/bills/{id}", { params: { path: { id: "bill-2" } } });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["bills"] });
  });

  it("patches only the changed fields of a bill", async () => {
    const patch = jest
      .spyOn(api, "PATCH")
      .mockResolvedValue({ data: { ...internet, active: false }, error: undefined, response: new Response() });

    const { result } = await renderHook(() => useUpdateBill(), { wrapper: createWrapper() });
    await act(() => result.current.mutateAsync({ id: "bill-1", active: false }));

    expect(patch).toHaveBeenCalledWith("/api/bills/{id}", {
      params: { path: { id: "bill-1" } },
      body: { active: false },
    });
  });
});

describe("usePayBill", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("posts today's date and the typed amount for the month", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: payment, error: undefined, response: new Response(null, { status: 201 }) });

    const { result } = await renderHook(() => usePayBill(), { wrapper: createWrapper() });
    await act(() => result.current.mutateAsync({ billId: "bill-1", month: "2026-11", amount: "130.50" }));

    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
      body: { date: "2026-11-15", amount: "130.50" },
    });
  });

  it("shows the row paid before the server answers", async () => {
    jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const queryClient = seededClient();

    const { result } = await renderHook(() => usePayBill(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      result.current.mutate({ billId: "bill-1", month: "2026-11", date: "2026-12-04" });
    });

    const paidRow = { ...internetRow, paid: true, payment_date: "2026-12-04", overdue: false, lands_on: null };
    await waitFor(() => expect(rowsOf(queryClient)).toEqual([paidRow, otherRow]));
    expect(rowsOf(queryClient, "2026-12")).toEqual([decemberRow]);
  });

  it("patches only the paid month's row where one list shows the bill twice, and rolls it back", async () => {
    let refuse: (reply: typeof conflict) => void = () => undefined;
    jest.spyOn(api, "POST").mockReturnValue(new Promise((resolve) => (refuse = resolve)));
    const queryClient = seededClient();
    const owedDecember = { ...decemberRow, paid: false, transaction_id: null };
    queryClient.setQueryData(["month", "2026-12"], { ...december, bills_of_month: [internetRow, owedDecember] });

    const { result } = await renderHook(() => usePayBill(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      result.current.mutate({ billId: "bill-1", month: "2026-12", date: "2027-01-04" });
    });

    await waitFor(() => expect(rowsOf(queryClient, "2026-12")?.[1].payment_date).toBe("2027-01-04"));
    expect(rowsOf(queryClient, "2026-12")?.[0]).toEqual(internetRow);
    await act(async () => refuse(conflict));
    await waitFor(() => expect(rowsOf(queryClient, "2026-12")).toEqual([internetRow, owedDecember]));
  });

  it("leaves a cached fatura under the month alone, never reading it as a month", async () => {
    jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const queryClient = seededClient();
    queryClient.setQueryData(["month", "2026-11", "fatura", "bill-2"], fatura);

    const { result } = await renderHook(() => usePayBill(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      result.current.mutate({ billId: "bill-2", month: "2026-11", amount: "312.40" });
    });

    await waitFor(() => expect(result.current.isPending).toBe(true));
    expect(queryClient.getQueryData(["month", "2026-11", "fatura", "bill-2"])).toEqual(fatura);
  });

  it("posts the date it is given, for a month other than today's", async () => {
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));

    const { result } = await renderHook(() => usePayBill(), { wrapper: createWrapper() });
    await act(async () => {
      result.current.mutate({ billId: "bill-2", month: "2026-10", amount: "312.40", date: "2026-10-15" });
    });

    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-2" }, query: { month: "2026-10" } },
      body: { date: "2026-10-15", amount: "312.40" },
    });
  });

  it("brings a removed month back into the balance at once, and out again when the payment fails", async () => {
    let answer: (reply: typeof conflict) => void = () => undefined;
    jest.spyOn(api, "POST").mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const queryClient = seededClient();
    const removedRow = { ...internetRow, skipped: true, lands_on: null, overdue: false };
    queryClient.setQueryData(["month", "2026-11"], { ...month, bills_of_month: [removedRow] });

    const { result } = await renderHook(() => usePayBill(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      result.current.mutate({ billId: "bill-1", month: "2026-11" });
    });

    expect(rowsOf(queryClient)?.[0]).toMatchObject({ paid: true, skipped: false });
    await act(async () => answer(conflict));
    await waitFor(() => expect(rowsOf(queryClient)).toEqual([removedRow]));
  });

  it("undoes only its own row when another payment is still in flight", async () => {
    let failFirst: (reply: typeof conflict) => void = () => undefined;
    jest
      .spyOn(api, "POST")
      .mockReturnValueOnce(new Promise((resolve) => (failFirst = resolve)))
      .mockReturnValue(new Promise(() => undefined));
    const queryClient = seededClient();
    const wrapper = createWrapper(queryClient);

    const first = await renderHook(() => usePayBill(), { wrapper });
    const second = await renderHook(() => usePayBill(), { wrapper });
    await act(async () => {
      first.result.current.mutate({ billId: "bill-1", month: "2026-11" });
    });
    await act(async () => {
      second.result.current.mutate({ billId: "bill-3", month: "2026-11" });
    });
    await act(async () => failFirst(conflict));

    await waitFor(() => expect(first.result.current.isError).toBe(true));
    expect(rowsOf(queryClient)).toEqual([
      internetRow,
      { ...otherRow, paid: true, payment_date: todayISO(), overdue: false, lands_on: null },
    ]);
  });

  it("puts the row back and refreshes bills, months, transactions, the forecast, reports and cofrinhos when the payment fails", async () => {
    jest.spyOn(api, "POST").mockResolvedValue(conflict);
    const queryClient = seededClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");

    const { result } = await renderHook(() => usePayBill(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync({ billId: "bill-1", month: "2026-11", amount: "99.00" }).catch(() => undefined);
    });

    await waitFor(() => expect(result.current.error).toMatchObject({ status: 409 }));
    expect(rowsOf(queryClient)).toEqual([internetRow, otherRow]);
    for (const key of ["bills", "month", "transactions", "transaction-count", "forecast", "report", "cofrinhos"])
      expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
  });
});

describe("useUnpayBill", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const paidMonth = {
    ...month,
    bills_of_month: [
      { ...internetRow, paid: true, payment_date: "2026-11-12", overdue: false, transaction_id: "tx-1" },
    ],
  };

  const noContent = { data: undefined, error: undefined, response: new Response(null, { status: 204 }) };

  it("accepts the empty 204 reply and leaves the row out of its month once its day came", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 10, 12) });
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const put = jest.spyOn(api, "PUT");
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["month", "2026-11"], paidMonth);
    queryClient.setQueryData(["month", "2026-12"], december);

    const { result } = await renderHook(() => useUnpayBill(), { wrapper: createWrapper(queryClient) });
    await act(() => result.current.mutateAsync({ billId: "bill-1", month: "2026-11" }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(remove).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
    });
    expect(put).not.toHaveBeenCalled();
    expect(rowsOf(queryClient)?.[0]).toMatchObject({
      paid: false,
      skipped: true,
      payment_date: null,
      transaction_id: null,
    });
    expect(rowsOf(queryClient, "2026-12")).toEqual([decemberRow]);
  });

  it("puts the row back to be paid while its day is ahead", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 9, 12) });
    jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["month", "2026-11"], paidMonth);

    const { result } = await renderHook(() => useUnpayBill(), { wrapper: createWrapper(queryClient) });
    await act(() => result.current.mutateAsync({ billId: "bill-1", month: "2026-11" }));

    expect(rowsOf(queryClient)?.[0]).toMatchObject({ paid: false, skipped: false });
  });

  const payThenUndo = async (row: Partial<Schemas["BillOfMonth"]>, times = 1) => {
    jest.useFakeTimers({ now: new Date(2026, 10, 9, 12) });
    jest.spyOn(api, "POST").mockResolvedValue({ data: payment, error: undefined, response: new Response() });
    jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const put = jest.spyOn(api, "PUT").mockResolvedValue(noContent);
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["month", "2026-11"], { ...month, bills_of_month: [{ ...internetRow, ...row }] });
    const wrapper = createWrapper(queryClient);
    const pay = await renderHook(() => usePayBill(), { wrapper });
    const unpay = await renderHook(() => useUnpayBill(), { wrapper });
    const target = { billId: "bill-1", month: "2026-11" };
    for (let round = 0; round < times; round += 1) {
      await act(() => pay.result.current.mutateAsync({ ...target, amount: "99.00", undo: round > 0 }));
      await act(() => unpay.result.current.mutateAsync(target));
    }
    return { put, row: rowsOf(queryClient)?.[0] };
  };

  it.each([1, 2])("takes a removed conta out again with its own amount, undone %i times", async (times) => {
    const { put, row } = await payThenUndo({ skipped: true, adjusted: true, amount: "150.00" }, times);

    expect(row).toMatchObject({ paid: false, skipped: true, adjusted: true, amount: "150.00" });
    expect(put).toHaveBeenCalledTimes(times);
    expect(put).toHaveBeenLastCalledWith("/api/bills/{id}/months/{month}", {
      params: { path: { id: "bill-1", month: "2026-11" } },
      body: { amount: "150.00", skipped: true },
    });
  });

  it("never writes a card's month, and shows its fatura's total again", async () => {
    const { put, row } = await payThenUndo({ skipped: true, is_card: true, amount: "500.00" });

    expect(row).toMatchObject({ paid: false, skipped: true, amount: "500.00" });
    expect(put).not.toHaveBeenCalled();
  });

  it("answers false when the month does not leave again", async () => {
    await payThenUndo({ skipped: true });
    const { result } = await renderHook(() => useUnpayBill(), { wrapper: createWrapper(createTestQueryClient()) });
    const target = { billId: "bill-1", month: "2026-11" };

    for (const reply of [Promise.resolve(conflict), Promise.reject(new TypeError("Network request failed"))]) {
      jest.mocked(api.PUT).mockReturnValue(reply);
      await act(async () => expect(await result.current.mutateAsync(target)).toBe(false));
    }
  });

  it("puts the paid row back when undoing fails", async () => {
    jest.spyOn(api, "DELETE").mockResolvedValue(conflict);
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["month", "2026-11"], paidMonth);

    const { result } = await renderHook(() => useUnpayBill(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync({ billId: "bill-1", month: "2026-11" }).catch(() => undefined);
    });

    expect(rowsOf(queryClient)).toEqual(paidMonth.bills_of_month);
  });
});

describe("useSetBillMonth", () => {
  afterEach(() => jest.restoreAllMocks());

  const renderSetMonth = async (onError = jest.fn()) => {
    const queryClient = seededClient();
    const { result } = await renderHook(() => useSetBillMonth({ billId: "bill-1", month: "2026-11" }, onError), {
      wrapper: createWrapper(queryClient),
    });
    return { queryClient, result, onError };
  };

  const noContent = { data: undefined, error: undefined, response: new Response(null, { status: 204 }) };

  it("puts the month's own amount and shows it adjusted at once, other months untouched", async () => {
    const put = jest.spyOn(api, "PUT").mockReturnValue(new Promise(() => undefined));
    const { queryClient, result } = await renderSetMonth();

    await act(async () => {
      result.current.mutate({ billId: "bill-1", month: "2026-11", amount: "150.00", skipped: false });
    });

    await waitFor(() => expect(rowsOf(queryClient)?.[0]).toMatchObject({ amount: "150.00", adjusted: true }));
    expect(put).toHaveBeenCalledWith("/api/bills/{id}/months/{month}", {
      params: { path: { id: "bill-1", month: "2026-11" } },
      body: { amount: "150.00", skipped: false },
    });
    expect(rowsOf(queryClient)?.[1]).toEqual(otherRow);
    expect(rowsOf(queryClient, "2026-12")).toEqual([decemberRow]);
  });

  it("skips the month: the row reads skipped at once", async () => {
    const put = jest.spyOn(api, "PUT").mockReturnValue(new Promise(() => undefined));
    const { queryClient, result } = await renderSetMonth();

    await act(async () => {
      result.current.mutate({ billId: "bill-1", month: "2026-11", amount: null, skipped: true });
    });

    await waitFor(() => expect(rowsOf(queryClient)?.[0]).toMatchObject({ skipped: true, lands_on: null }));
    expect(put).toHaveBeenCalledWith("/api/bills/{id}/months/{month}", {
      params: { path: { id: "bill-1", month: "2026-11" } },
      body: { amount: null, skipped: true },
    });
  });

  it("deletes the month's own state to go back to the bill's normal amount", async () => {
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const { queryClient, result } = await renderSetMonth();
    queryClient.setQueryData(["month", "2026-11"], {
      ...month,
      bills_of_month: [{ ...internetRow, amount: "150.00", adjusted: true }],
    });

    await act(() =>
      result.current.mutateAsync({
        billId: "bill-1",
        month: "2026-11",
        amount: null,
        skipped: false,
        normal: "120.00",
      }),
    );

    expect(remove).toHaveBeenCalledWith("/api/bills/{id}/months/{month}", {
      params: { path: { id: "bill-1", month: "2026-11" } },
    });
    expect(rowsOf(queryClient)?.[0]).toMatchObject({ amount: "120.00", adjusted: false, skipped: false });
  });

  it("sends Desfazer only once the change it undoes has settled", async () => {
    let settle: (reply: typeof noContent) => void = () => undefined;
    const put = jest.spyOn(api, "PUT").mockReturnValue(
      new Promise((resolve) => {
        settle = resolve;
      }),
    );
    const remove = jest.spyOn(api, "DELETE").mockResolvedValue(noContent);
    const { result } = await renderSetMonth();

    await act(async () => {
      result.current.mutate({ billId: "bill-1", month: "2026-11", amount: null, skipped: true });
      result.current.mutate({ billId: "bill-1", month: "2026-11", amount: null, skipped: false });
    });

    expect(put).toHaveBeenCalledTimes(1);
    expect(remove).not.toHaveBeenCalled();
    await act(async () => settle(noContent));
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
  });

  it("puts the row back and hands the refusal to onError", async () => {
    jest.spyOn(api, "PUT").mockResolvedValue(conflict);
    const { queryClient, result, onError } = await renderSetMonth();

    await act(async () => {
      await result.current
        .mutateAsync({ billId: "bill-1", month: "2026-11", amount: null, skipped: true })
        .catch(() => undefined);
    });

    expect(rowsOf(queryClient)).toEqual(month.bills_of_month);
    expect(onError).toHaveBeenCalled();
  });
});
