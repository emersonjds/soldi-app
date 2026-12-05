import { act, renderHook, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";
import { createWrapper } from "@/shared/testing/providers";

import { useAddTransactionForm } from "./model";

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
});
