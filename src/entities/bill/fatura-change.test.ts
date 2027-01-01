import { act, renderHook } from "@testing-library/react-native";

import { monthQuery } from "@/entities/month/@x/bill";
import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { useFaturaChange } from "./fatura-change";
import { billsQuery, faturaQuery } from "./queries";

const nubank: Schemas["Bill"] = {
  id: "card-nubank",
  category_id: "cards",
  name: "Nubank",
  due_day: 15,
  closing_day: 8,
  active: true,
  variable: false,
};

const purchase = (extra: { date?: string; amount?: string; card_id?: string | null } = {}) => ({
  date: "2026-11-02",
  amount: "20.00",
  card_id: "card-nubank",
  ...extra,
});

type Fatura = { total: string; paid: string };

type Row = Partial<Pick<Schemas["BillOfMonth"], "due_date" | "paid" | "payment_date" | "skipped">>;

type Setup = { rows?: Record<string, Row>; card?: Partial<Schemas["Bill"]>; hangs?: "fatura" | "month" | "both" };

const setup = async (faturas: Record<string, Fatura>, { rows = {}, card, hangs }: Setup = {}) => {
  const get = jest.spyOn(api, "GET").mockImplementation((path, options) => {
    const { month } = (options as { params: { path: { month: string } } }).params.path;
    const isFatura = path === "/api/months/{month}/faturas/{card_id}";
    if (hangs === "both" || hangs === (isFatura ? "fatura" : "month")) return new Promise(() => undefined);
    const row = rows[month] && { bill_id: nubank.id, paid: false, skipped: false, ...rows[month] };
    const data = isFatura ? faturas[month] : row && { bills_of_month: [row] };
    if (!data) return Promise.reject(new TypeError("Network request failed"));
    return Promise.resolve({ data: { month, ...data }, error: undefined, response: new Response() });
  });
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(billsQuery.queryKey, [
    { ...nubank, ...card },
    { ...nubank, id: "bill-rent", closing_day: null },
  ]);
  const { result } = await renderHook(() => useFaturaChange(), { wrapper: createWrapper(queryClient) });
  const announce: typeof result.current.changed = (before, after) => act(() => result.current.changed(before, after));
  const join: typeof result.current.joined = (created) => act(() => result.current.joined(created));
  return { announce, join, get, queryClient };
};

const message = () => useToastStore.getState().toast?.message.replace(/\u00a0/g, " ");

describe("useFaturaChange", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 20, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    useToastStore.setState({ toast: null });
  });

  it("says nothing once the session's data is gone", async () => {
    const { join, queryClient, get } = await setup({});
    get.mockImplementation(() => {
      queryClient.clear();
      return Promise.reject(new TypeError("Network request failed"));
    });
    await join(purchase({ date: "2026-11-20" }));
    expect(message()).toBeUndefined();
  });

  it("reads the fatura again instead of joining a read that began before the save", async () => {
    const { join, queryClient, get } = await setup({ "2026-12": { total: "200.00", paid: "0.00" } });
    const answer = get.getMockImplementation();
    get.mockImplementation(() => new Promise(() => undefined));
    void queryClient.fetchQuery(faturaQuery("2026-12", nubank.id)).catch(() => undefined);
    void queryClient.fetchQuery(monthQuery("2026-12")).catch(() => undefined);
    if (answer) get.mockImplementation(answer);
    await join(purchase({ date: "2026-11-20" }));
    expect(message()).toContain("Fatura de dezembro: R$ 200,00.");
  });

  it("says the new total of a settled fatura an edit moved", async () => {
    const { announce } = await setup({ "2026-11": { total: "520.00", paid: "520.00" } });
    await announce(purchase({ amount: "10.00" }), purchase());
    expect(message()).toBe("Fatura de novembro passou para R$ 520,00");
  });

  it("says it of a fatura paid in full before its day", async () => {
    const { announce } = await setup({ "2026-12": { total: "90.00", paid: "90.00" } });
    await announce(purchase({ date: "2026-11-10", amount: "10.00" }), purchase({ date: "2026-11-10" }));
    expect(message()).toBe("Fatura de dezembro passou para R$ 90,00");
  });

  it("says R$ 0,00 when the last purchase of a settled fatura is deleted", async () => {
    const { announce } = await setup({ "2026-11": { total: "0.00", paid: "0.00" } });
    await announce(purchase());
    expect(message()).toBe("Fatura de novembro passou para R$ 0,00");
  });

  it.each([
    ["part paid", { "2026-11": { total: "520.00", paid: "300.00" } }],
    ["unread", {}],
  ])("says nothing of a fatura %s", async (_state, faturas) => {
    const { announce } = await setup(faturas);
    await announce(purchase({ amount: "10.00" }), purchase());
    expect(message()).toBeUndefined();
  });

  it("says nothing of an empty fatura whose day is ahead", async () => {
    const { announce } = await setup({ "2026-12": { total: "0.00", paid: "0.00" } });
    await announce(purchase({ date: "2026-11-10" }));
    expect(message()).toBeUndefined();
  });

  it("names both faturas when the edit moves the purchase between them", async () => {
    const { announce } = await setup({
      "2026-10": { total: "80.00", paid: "80.00" },
      "2026-11": { total: "120.00", paid: "120.00" },
    });
    await announce(purchase({ date: "2026-10-02" }), purchase());
    expect(message()).toBe("Fatura de outubro passou para R$ 80,00. Fatura de novembro passou para R$ 120,00");
  });

  it.each([
    ["the total stays", purchase(), purchase({ date: "2026-11-03" })],
    ["the entry is on no card", purchase({ card_id: null }), purchase({ card_id: null, amount: "30.00" })],
    ["the entry pays a conta", purchase({ card_id: "bill-rent" }), undefined],
  ])("reads no fatura when %s", async (_why, before, after) => {
    const { announce, get } = await setup({ "2026-11": { total: "520.00", paid: "520.00" } });
    await announce(before, after);
    expect(get).not.toHaveBeenCalled();
    expect(message()).toBeUndefined();
  });

  it("leaves a toast that still offers Desfazer in place", async () => {
    const { announce } = await setup({ "2026-11": { total: "520.00", paid: "520.00" } });
    useToastStore.setState({ toast: { message: "Lançamento excluído", onUndo: jest.fn() } });
    await announce(purchase());
    expect(message()).toBe("Lançamento excluído");
  });

  describe("joined (D71)", () => {
    const december = { "2026-12": { total: "240.00", paid: "0.00" } };
    const ahead = purchase({ date: "2026-11-10" });

    it("says the fatura, its total read after the save and the day it leaves the Saldo", async () => {
      const { join, queryClient } = await setup(december, { rows: { "2026-12": { due_date: "2026-12-15" } } });
      queryClient.setQueryData(["month", "2026-12", "fatura", nubank.id], { month: "2026-12", total: "220.00" });
      await join(ahead);
      expect(message()).toBe("Anotado no Nubank. Fatura de dezembro: R$ 240,00. Sai do saldo dia 15/12.");
    });

    it.each([
      ["the day before closing", "2026-12-02", "2026-12-02", 3, 10, "2026-12-10", "Fatura de dezembro", "10/12"],
      [
        "on the closing day, into the next year",
        "2026-12-03",
        "2026-12-03",
        3,
        10,
        "2027-01-10",
        "Fatura de janeiro",
        "10/01",
      ],
      [
        "closing on the 31st, on a short month's last day",
        "2026-11-30",
        "2026-11-30",
        31,
        10,
        "2027-01-10",
        "Fatura de janeiro",
        "10/01",
      ],
      ["due before it closes", "2026-11-05", "2026-11-05", 25, 5, "2026-12-05", "Fatura de dezembro", "05/12"],
      [
        "due on the 31st of a short month",
        "2027-02-02",
        "2027-02-02",
        3,
        31,
        "2027-02-28",
        "Fatura de fevereiro",
        "28/02",
      ],
      ["dated in the past", "2026-12-04", "2026-12-01", 3, 10, "2026-12-10", "Fatura de dezembro", "10/12"],
      [
        "dated a year ahead",
        "2026-12-04",
        "2027-12-04",
        3,
        10,
        "2028-01-10",
        "Fatura de janeiro de 2028",
        "10/01/2028",
      ],
    ])("names the fatura of a purchase %s", async (_case, today, date, closing_day, due_day, due_date, name, day) => {
      jest.setSystemTime(new Date(`${today}T12:00:00`));
      const month = due_date.slice(0, 7);
      const { join } = await setup(
        { [month]: { total: "20.00", paid: "0.00" } },
        { rows: { [month]: { due_date } }, card: { closing_day, due_day } },
      );
      await join(purchase({ date }));
      expect(message()).toBe(`Anotado no Nubank. ${name}: R$ 20,00. Sai do saldo dia ${day}.`);
    });

    it("leaves the total out when the fatura fails", async () => {
      const { join } = await setup({}, { rows: { "2026-12": { due_date: "2026-12-15" } } });
      await join(ahead);
      expect(message()).toBe("Anotado no Nubank. Sai do saldo dia 15/12.");
    });

    it.each([
      ["part paid", "200.00", { paid: true, payment_date: "2026-11-18" }],
      ["part marked ahead", "200.00", { paid: true, payment_date: "2026-12-08" }],
      ["out of the month", "0.00", { skipped: true }],
    ])("names no day for a fatura %s", async (_case, paid, row) => {
      const { join } = await setup(
        { "2026-12": { total: "240.00", paid } },
        { rows: { "2026-12": { due_date: "2026-12-15", ...row } } },
      );
      await join(ahead);
      expect(message()).toBe("Anotado no Nubank. Fatura de dezembro: R$ 240,00.");
    });

    it.each([
      ["fatura", "Anotado no Nubank. Sai do saldo dia 15/12."],
      ["month", "Anotado no Nubank. Fatura de dezembro: R$ 240,00."],
      ["both", "Anotado no Nubank."],
    ] as const)("waits 2 seconds at most when the read never answers: %s", async (hangs, said) => {
      const { join } = await setup(december, { rows: { "2026-12": { due_date: "2026-12-15" } }, hangs });
      const announced = join(ahead);
      await act(() => jest.advanceTimersByTimeAsync(1_900));
      expect(message()).toBeUndefined();
      await act(() => jest.advanceTimersByTimeAsync(100));
      await announced;
      expect(message()).toBe(said);
    });

    it.each([
      ["already paid", "2026-11-18", ""],
      ["with its payment still ahead", "2026-12-01", ". Sai do saldo dia 01/12."],
    ])("says the new total of a fatura %s", async (_case, payment_date, when) => {
      const { join } = await setup(
        { "2026-12": { total: "520.00", paid: "520.00" } },
        { rows: { "2026-12": { due_date: "2026-12-15", paid: true, payment_date } } },
      );
      await join(ahead);
      expect(message()).toBe(`Fatura de dezembro passou para R$ 520,00${when}`);
    });

    it.each([
      ["settled", "520.00", "Fatura de novembro passou para R$ 520,00"],
      ["part paid", "300.00", "Anotado no Nubank."],
    ])("says of a past fatura %s", async (_case, paid, said) => {
      const { join } = await setup({ "2026-11": { total: "520.00", paid } });
      await join(purchase());
      expect(message()).toBe(said);
    });

    it.each([null, "bill-rent"])("says nothing and reads nothing off a card: %s", async (card_id) => {
      const { join, get } = await setup(december);
      await join(purchase({ card_id }));
      expect(get).not.toHaveBeenCalled();
      expect(message()).toBeUndefined();
    });
  });
});
