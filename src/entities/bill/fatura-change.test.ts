import { act, renderHook } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { useFaturaChange } from "./fatura-change";
import { billsQuery } from "./queries";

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

const setup = async (faturas: Record<string, Fatura>) => {
  const get = jest.spyOn(api, "GET").mockImplementation((_path, options) => {
    const { month } = (options as { params: { path: { month: string } } }).params.path;
    const fatura = faturas[month];
    if (!fatura) return Promise.reject(new TypeError("Network request failed"));
    return Promise.resolve({ data: { month, ...fatura }, error: undefined, response: new Response() });
  });
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(billsQuery.queryKey, [nubank, { ...nubank, id: "bill-rent", closing_day: null }]);
  const { result } = await renderHook(() => useFaturaChange(), { wrapper: createWrapper(queryClient) });
  const announce: typeof result.current = (before, after) => act(() => result.current(before, after));
  return { announce, get };
};

const message = () => useToastStore.getState().toast?.message.replace(/\u00a0/g, " ");

describe("useFaturaChange", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 20, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    useToastStore.setState({ toast: null });
  });

  it("says the new total of a settled fatura a purchase joined", async () => {
    const { announce } = await setup({ "2026-11": { total: "520.00", paid: "520.00" } });
    await announce(undefined, purchase());
    expect(message()).toBe("Fatura de novembro passou para R$ 520,00");
  });

  it("says it of a fatura paid in full before its day", async () => {
    const { announce } = await setup({ "2026-12": { total: "90.00", paid: "90.00" } });
    await announce(undefined, purchase({ date: "2026-11-10" }));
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
    await announce(undefined, purchase());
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
    ["the entry pays a conta", undefined, purchase({ card_id: "bill-rent" })],
  ])("reads no fatura when %s", async (_why, before, after) => {
    const { announce, get } = await setup({ "2026-11": { total: "520.00", paid: "520.00" } });
    await announce(before, after);
    expect(get).not.toHaveBeenCalled();
    expect(message()).toBeUndefined();
  });

  it("leaves a toast that still offers Desfazer in place", async () => {
    const { announce } = await setup({ "2026-11": { total: "520.00", paid: "520.00" } });
    useToastStore.setState({ toast: { message: "Lançamento excluído", onUndo: jest.fn() } });
    await announce(undefined, purchase());
    expect(message()).toBe("Lançamento excluído");
  });
});
