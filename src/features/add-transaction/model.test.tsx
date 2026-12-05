import { act, renderHook, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";
import { createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { installmentCents, maxCount, seriesEnd, seriesHelper, useAddTransactionForm } from "./model";

const CATEGORY_ID = "11111111-1111-1111-1111-111111111111";

const category: Schemas["Category"] = {
  id: CATEGORY_ID,
  name: "Mercado",
  kind: "daily",
  color: "cat-3",
  icon: "shopping-cart",
  is_card_group: false,
  is_savings: false,
};

const transaction: Schemas["Transaction"] = {
  id: "22222222-2222-2222-2222-222222222222",
  amount: "184.31",
  category,
  date: todayISO(),
  kind: "daily",
};

const renderForm = async (onDone = jest.fn()) => {
  const { result } = await renderHook(() => useAddTransactionForm(onDone), { wrapper: createWrapper() });
  return { result, onDone };
};

describe("useAddTransactionForm", () => {
  beforeEach(() => useToastStore.setState({ toast: null, pendingIds: new Set() }));
  afterEach(() => jest.restoreAllMocks());

  it("asks for an amount and a category before calling the API", async () => {
    const post = jest.spyOn(api, "POST");
    const { result, onDone } = await renderForm();

    await act(() => result.current.onSubmit());

    expect(result.current.form.getFieldState("amountCents").error?.message).toBe("Informe um valor");
    expect(result.current.form.getFieldState("categoryId").error?.message).toBe("Escolha uma categoria");
    expect(post).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("posts the amount as an API decimal and finishes", async () => {
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: transaction, error: undefined, response: new Response(null, { status: 201 }) });
    const { result, onDone } = await renderForm();

    await act(async () => {
      result.current.form.setValue("amountCents", 18_431);
      result.current.form.setValue("categoryId", CATEGORY_ID);
      await result.current.onSubmit();
    });

    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { amount: "184.31", category_id: CATEGORY_ID, kind: "daily", date: todayISO(), note: null },
    });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it("says the broken rule in fixed copy and stays open when the API refuses", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: {
        detail: "The date is before the opening date.",
        status: 422,
        title: "Rule broken",
        type: "urn:soldi:error:before-opening-date",
      },
      response: new Response(null, { status: 422 }),
    });
    const { result, onDone } = await renderForm();

    await act(async () => {
      result.current.form.setValue("amountCents", 500);
      result.current.form.setValue("categoryId", CATEGORY_ID);
      result.current.form.setValue("note", "feira");
      await result.current.onSubmit();
    });

    await waitFor(() => expect(result.current.submitError).toBe("A data é anterior à abertura da conta."));
    expect(result.current.form.getValues("note")).toBe("feira");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("falls back to a generic message when the failure has no detail", async () => {
    jest.spyOn(api, "POST").mockRejectedValue(new TypeError("Network request failed"));
    const { result } = await renderForm();

    await act(async () => {
      result.current.form.setValue("amountCents", 500);
      result.current.form.setValue("categoryId", CATEGORY_ID);
      await result.current.onSubmit();
    });

    await waitFor(() => expect(result.current.submitError).toBe("Não foi possível salvar. Tente de novo."));
  });

  it("falls back to the generic message when the problem has no detail", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { status: 502, title: "Bad Gateway", type: "about:blank" },
      response: new Response(null, { status: 502, statusText: "Bad Gateway" }),
    });
    const { result } = await renderForm();

    await act(async () => {
      result.current.form.setValue("amountCents", 500);
      result.current.form.setValue("categoryId", CATEGORY_ID);
      await result.current.onSubmit();
    });

    await waitFor(() => expect(result.current.submitError).toBe("Não foi possível salvar. Tente de novo."));
  });

  it("sends one request when Salvar is pressed twice in a row", async () => {
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: transaction, error: undefined, response: new Response(null, { status: 201 }) });
    const { result, onDone } = await renderForm();

    await act(async () => {
      result.current.form.setValue("amountCents", 500);
      result.current.form.setValue("categoryId", CATEGORY_ID);
      await Promise.all([result.current.onSubmit(), result.current.onSubmit()]);
    });

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "a monthly repeat",
      { mode: "repeat", every: "month", count: 12 },
      { repeat_months: 12, repeat_every: "month" },
      "12 lançamentos criados",
    ],
    [
      "a weekly repeat",
      { mode: "repeat", every: "week", count: 3 },
      { repeat_months: 3, repeat_every: "week" },
      "3 lançamentos criados",
    ],
    [
      "installments of the total",
      { mode: "installments", every: "week", count: 3 },
      { installments: 3 },
      "3 lançamentos criados",
    ],
    ["a single entry", { mode: "none", every: "month", count: 6 }, {}, undefined],
  ] as const)("posts %s", async (_name, series, extra, toast) => {
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: transaction, error: undefined, response: new Response(null, { status: 201 }) });
    const { result, onDone } = await renderForm();

    await act(async () => {
      result.current.form.setValue("amountCents", 10_000);
      result.current.form.setValue("categoryId", CATEGORY_ID);
      result.current.form.setValue("mode", series.mode);
      result.current.form.setValue("every", series.every);
      result.current.form.setValue("count", series.count);
      await result.current.onSubmit();
    });

    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { amount: "100.00", category_id: CATEGORY_ID, kind: "daily", date: todayISO(), note: null, ...extra },
    });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(useToastStore.getState().toast?.message).toBe(toast);
  });

  it("refuses a yearly repeat past 2100, where the API stops", async () => {
    const post = jest.spyOn(api, "POST");
    const { result } = await renderForm();

    await act(async () => {
      result.current.form.setValue("amountCents", 1_000);
      result.current.form.setValue("categoryId", CATEGORY_ID);
      result.current.form.setValue("date", "2095-03-10");
      result.current.form.setValue("mode", "repeat");
      result.current.form.setValue("every", "year");
      result.current.form.setValue("count", 7);
      await result.current.onSubmit();
    });

    expect(result.current.form.getFieldState("count").error?.message).toBe("A repetição vai até 2100.");
    expect(post).not.toHaveBeenCalled();
  });

  it("refuses installments that would leave a parcel at zero", async () => {
    const post = jest.spyOn(api, "POST");
    const { result } = await renderForm();

    await act(async () => {
      result.current.form.setValue("amountCents", 2);
      result.current.form.setValue("categoryId", CATEGORY_ID);
      result.current.form.setValue("mode", "installments");
      result.current.form.setValue("count", 3);
      await result.current.onSubmit();
    });

    expect(result.current.form.getFieldState("amountCents").error?.message).toBe(
      "Cada parcela precisa de pelo menos R$ 0,01.",
    );
    expect(post).not.toHaveBeenCalled();
  });
});

describe("installmentCents", () => {
  it.each([
    [100_001, 10, 10_000, 10_001],
    [10_000, 3, 3_333, 3_334],
    [1_200, 12, 100, 100],
    [2, 2, 1, 1],
    [99_999, 60, 1_666, 1_705],
  ])("splits %i cents in %i parcels: each %i, the last %i", (total, count, each, last) => {
    expect(installmentCents(total, count)).toEqual({ each, last });
  });
});

describe("seriesEnd", () => {
  it.each([
    ["month", "2026-11-10", 12, "out 2027"],
    ["month", "2026-01-31", 2, "fev 2026"],
    ["week", "2026-12-01", 5, "29 dez 2026"],
    ["day", "2026-12-30", 3, "1 jan 2027"],
    ["year", "2026-02-28", 11, "2036"],
    ["year", "2095-02-28", 12, "2100"],
  ] as const)("ends a %s series from %s after %i at %s", (every, date, count, end) => {
    expect(seriesEnd(every, date, count)).toBe(end);
  });
});

describe("maxCount", () => {
  it.each([
    ["year", "2095-03-10", 6],
    ["year", "2026-03-10", 60],
    ["month", "2095-03-10", 60],
  ] as const)("caps a %s series from %s at %i entries", (every, date, max) => {
    expect(maxCount(every, date)).toBe(max);
  });
});

describe("seriesHelper", () => {
  const plain = (text: string | null) => text?.replace(/\s/g, " ") ?? null;

  it.each([
    [{ mode: "repeat", every: "month", count: 12, amountCents: 3_990 }, "12× R$ 39,90 · até out 2027"],
    [{ mode: "repeat", every: "week", count: 5, amountCents: 1_000 }, "5× R$ 10,00 · até 9 dez 2026"],
    [{ mode: "installments", every: "month", count: 10, amountCents: 100_001 }, "10× R$ 100,00 (última R$ 100,01)"],
    [{ mode: "installments", every: "month", count: 12, amountCents: 1_200 }, "12× R$ 1,00"],
    [{ mode: "none", every: "month", count: 12, amountCents: 1_200 }, null],
  ] as const)("reads %o as %s", (values, helper) => {
    expect(plain(seriesHelper({ ...values, date: "2026-11-11" }))).toBe(helper);
  });
});
