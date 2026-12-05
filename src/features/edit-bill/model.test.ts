import { act, renderHook } from "@testing-library/react-native";

import type { Bill } from "@/entities/bill/model";
import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { parseBillPrefill, useEditBillForm } from "./model";

const rent: Bill = {
  id: "bill-1",
  category_id: "id-Aluguel",
  name: "Aluguel",
  amount: "1234.56",
  due_day: 5,
  active: true,
  variable: false,
};

const renderForm = async (bill?: Bill) => {
  const { result } = await renderHook(() => useEditBillForm(bill, jest.fn()), { wrapper: createWrapper() });
  return result;
};

describe("useEditBillForm", () => {
  afterEach(() => jest.restoreAllMocks());

  it("prefills the bill with its amount in integer cents", async () => {
    const result = await renderForm(rent);

    expect(result.current.form.getValues()).toEqual({
      name: "Aluguel",
      amountCents: 123_456,
      dueDay: "5",
      categoryId: "id-Aluguel",
      variable: false,
      parcelado: false,
      installments: 12,
      current: 1,
    });
  });

  it("names every missing field before calling the API", async () => {
    const post = jest.spyOn(api, "POST");
    const result = await renderForm();

    await act(async () => {
      result.current.form.setValue("name", "   ");
      result.current.form.setValue("dueDay", "32");
      await result.current.onSubmit();
    });

    const messageOf = (field: "name" | "amountCents" | "dueDay" | "categoryId") =>
      result.current.form.getFieldState(field).error?.message;
    expect(messageOf("name")).toBe("Informe o nome");
    expect(messageOf("amountCents")).toBe("Informe um valor");
    expect(messageOf("dueDay")).toBe("Escolha um dia de 1 a 31");
    expect(messageOf("categoryId")).toBe("Escolha uma categoria");
    expect(post).not.toHaveBeenCalled();
  });
});

describe("parseBillPrefill", () => {
  const CATEGORY_ID = "0f8fad5b-d9cb-469f-a165-70867728950e";

  it.each([
    ["a Lançar hand-over", { amount: "39.90", categoryId: CATEGORY_ID }, { amount: "39.90", categoryId: CATEGORY_ID }],
    ["no params", {}, { amount: undefined, categoryId: undefined }],
    ["a non-decimal amount", { amount: "abc", categoryId: "" }, { amount: undefined, categoryId: undefined }],
    ["an amount without cents", { amount: "39", categoryId: "x" }, { amount: undefined, categoryId: undefined }],
    [
      "repeated params",
      { amount: ["12.00", "99.00"], categoryId: [CATEGORY_ID, "x"] },
      { amount: "12.00", categoryId: CATEGORY_ID },
    ],
    ["empty repeated params", { amount: [], categoryId: [] }, { amount: undefined, categoryId: undefined }],
  ])("reads %s", (_name, params, prefill) => {
    expect(parseBillPrefill(params)).toEqual(prefill);
  });
});
