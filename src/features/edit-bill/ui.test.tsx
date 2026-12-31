import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";

import type { Bill } from "@/entities/bill/model";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { EditBillSheet } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const category = (
  name: string,
  kind: Schemas["CategoryKind"],
  extra: Partial<Schemas["Category"]> = {},
): Schemas["Category"] => ({
  id: `id-${name}`,
  name,
  kind,
  color: "cat-3",
  icon: "house",
  is_card_group: false,
  is_savings: false,
  ...extra,
});

const categories = [
  category("Aluguel", "bill"),
  category("Internet", "bill"),
  category("Mercado", "daily"),
  category("Condomínio", "bill", { parent_id: "id-Aluguel" }),
  category("Nubank", "bill", { is_card_group: true }),
  category("Reserva", "bill", { is_savings: true }),
];

const rent: Bill = {
  id: "bill-1",
  category_id: "id-Aluguel",
  name: "Aluguel",
  amount: "1234.56",
  due_day: 5,
  active: true,
  variable: false,
};

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

const reply = (bill: Bill) => Promise.resolve({ data: bill, error: undefined, response: new Response() });

const refusal = {
  data: undefined,
  error: { detail: "Parcelada não pausa", status: 422, title: "Unprocessable", type: "urn:soldi:error:x" },
  response: new Response(null, { status: 422 }),
};

const mockCategories = (fail = false) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (fail) return Promise.reject(new TypeError("Network request failed"));
    const data = path === "/api/months/{month}" ? { bills_of_month: [] } : categories;
    return Promise.resolve({ data, error: undefined, response: new Response() });
  });

const renderSheet = async (bill?: Bill, readyText = "Aluguel") => {
  const onClose = jest.fn();
  await render(<EditBillSheet bill={bill} onClose={onClose} />, { wrapper: createWrapper() });
  await screen.findAllByText(readyText);
  return { onClose, user: userEvent.setup() };
};

const typeAmount = async (user: ReturnType<typeof userEvent.setup>, ...keys: string[]) => {
  for (const key of keys) await user.press(screen.getByText(key));
};

const patchOf = (body: Schemas["UpdateBill"]) => ["/api/bills/{id}", { params: { path: { id: "bill-1" } }, body }];

describe("EditBillSheet", () => {
  afterEach(() => jest.restoreAllMocks());

  it("asks for every field once Salvar is pressed on a new bill", async () => {
    mockCategories();
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    expect(screen.getByText("Nova conta fixa")).toBeOnTheScreen();
    expect(screen.queryByText("Pausar conta")).not.toBeOnTheScreen();
    await user.press(screen.getByText("Salvar"));

    expect(await screen.findByText("Informe o nome")).toBeOnTheScreen();
    expect(screen.getByText("Informe um valor")).toBeOnTheScreen();
    expect(screen.getByText("Escolha um dia de 1 a 31")).toBeOnTheScreen();
    expect(screen.getByText("Escolha uma categoria")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("starts a new bill from the amount and category Lançar handed over", async () => {
    mockCategories();
    const post = jest.spyOn(api, "POST").mockReturnValue(reply(rent));
    const onClose = jest.fn();
    await render(<EditBillSheet prefill={{ amount: "39.90", categoryId: "id-Internet" }} onClose={onClose} />, {
      wrapper: createWrapper(),
    });
    await screen.findByText("Internet");
    const user = userEvent.setup();

    expect(screen.getByLabelText(/R\$\s39,90/)).toBeOnTheScreen();
    await user.type(screen.getByLabelText("Nome"), "Internet");
    await user.type(screen.getByLabelText("Dia do vencimento"), "10");
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/bills", {
      body: { name: "Internet", amount: "39.90", due_day: 10, category_id: "id-Internet" },
    });
  });

  it("lists only top-level bill categories", async () => {
    mockCategories();
    await renderSheet();

    expect(screen.getByText("Internet")).toBeOnTheScreen();
    for (const hidden of ["Mercado", "Condomínio", "Nubank", "Reserva"]) {
      expect(screen.queryByText(hidden)).not.toBeOnTheScreen();
    }
  });

  it("creates a variable bill with the amount as a Decimal string", async () => {
    mockCategories();
    const post = jest.spyOn(api, "POST").mockReturnValue(reply(rent));
    const { user, onClose } = await renderSheet();

    expect(screen.getByText("Valor mensal")).toBeOnTheScreen();
    expect(screen.getByText("Paga sozinha no dia do vencimento.")).toBeOnTheScreen();
    await user.type(screen.getByLabelText("Nome"), "Luz");
    await typeAmount(user, "1", "5", "0");
    await user.press(screen.getByLabelText("Valor varia todo mês"));
    await user.type(screen.getByLabelText("Dia do vencimento"), "10");
    await user.press(screen.getByText("Internet"));
    expect(screen.getByText("Valor estimado")).toBeOnTheScreen();
    expect(screen.getByText("O valor fica como estimativa e você ajusta ao pagar.")).toBeOnTheScreen();
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/bills", {
      body: { name: "Luz", amount: "1.50", due_day: 10, category_id: "id-Internet", variable: true },
    });
  });

  it("prefills the bill and patches its fields, leaving variable alone when unchanged", async () => {
    mockCategories();
    const patch = jest.spyOn(api, "PATCH").mockReturnValue(reply(rent));
    const { user, onClose } = await renderSheet(rent);

    expect(screen.getByText("Editar conta fixa")).toBeOnTheScreen();
    expect(screen.getByLabelText(/1\.234,56/)).toBeOnTheScreen();
    expect(screen.getByLabelText("Dia do vencimento")).toHaveDisplayValue("5");
    await user.clear(screen.getByLabelText("Nome"));
    await user.type(screen.getByLabelText("Nome"), "Aluguel novo");
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith(
      ...patchOf({ name: "Aluguel novo", amount: "1234.56", due_day: 5, category_id: "id-Aluguel" }),
    );
  });

  it("sends one request on a double tap", async () => {
    mockCategories();
    const patch = jest.spyOn(api, "PATCH").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderSheet(rent);

    await user.press(screen.getByText("Salvar"));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    await user.press(screen.getByText("Salvar"));

    expect(patch).toHaveBeenCalledTimes(1);
  });

  it("keeps the sheet open with a fixed text, never the server's, when saving fails", async () => {
    mockCategories();
    jest.spyOn(api, "PATCH").mockResolvedValue(refusal);
    const { user, onClose } = await renderSheet(rent);

    await user.press(screen.getByText("Salvar"));

    expect(await screen.findByText(SAVE_FAILED)).toBeOnTheScreen();
    expect(screen.queryByText("Parcelada não pausa")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Nome")).toHaveDisplayValue("Aluguel");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says a bill cannot end before its paid months", async () => {
    mockCategories();
    jest.spyOn(api, "PATCH").mockResolvedValue({
      ...refusal,
      error: { ...refusal.error, errors: [{ field: "last_month", message: "must keep the paid months" }] },
    });
    const { user } = await renderSheet(rent);

    await user.press(screen.getByText("Salvar"));

    expect(await screen.findByText("Não dá para encerrar antes dos meses já pagos.")).toBeOnTheScreen();
  });

  it("asks inside the sheet before pausing and sends only active false, once", async () => {
    mockCategories();
    let answerPatch: () => void = () => undefined;
    const patch = jest
      .spyOn(api, "PATCH")
      .mockReturnValue(new Promise((resolve) => (answerPatch = () => resolve(reply({ ...rent, active: false })))));
    const { user, onClose } = await renderSheet(rent);

    await user.press(screen.getByText("Pausar conta"));

    expect(screen.getByText("Pausar Aluguel?")).toBeOnTheScreen();
    expect(screen.getByText("Ela deixa de entrar nos próximos meses.")).toBeOnTheScreen();
    expect(screen.queryByText("Pausar conta")).not.toBeOnTheScreen();

    await user.press(screen.getByText("Cancelar"));
    expect(patch).not.toHaveBeenCalled();
    expect(screen.queryByText("Pausar Aluguel?")).not.toBeOnTheScreen();

    await user.press(screen.getByText("Pausar conta"));
    await user.press(screen.getByText("Pausar"));
    await user.press(screen.getByText("Pausar"));
    expect(patch).toHaveBeenCalledTimes(1);

    await act(async () => answerPatch());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith(...patchOf({ active: false }));
  });

  it("resumes a paused bill without asking", async () => {
    mockCategories();
    const patch = jest.spyOn(api, "PATCH").mockReturnValue(reply(rent));
    const { user, onClose } = await renderSheet({ ...rent, active: false });

    await user.press(screen.getByText("Retomar conta"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith(...patchOf({ active: true }));
    expect(screen.queryByText("Pausar Aluguel?")).not.toBeOnTheScreen();
  });

  it("shows the fixed error when pausing fails", async () => {
    mockCategories();
    jest.spyOn(api, "PATCH").mockResolvedValue(refusal);
    const { user, onClose } = await renderSheet({ ...rent, active: false });

    await user.press(screen.getByText("Retomar conta"));

    expect(await screen.findByText(SAVE_FAILED)).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("hides the pause button on a parcelado bill", async () => {
    mockCategories();
    await renderSheet({ ...rent, installments: 10, last_month: "2027-06" });

    expect(screen.queryByText("Pausar conta")).not.toBeOnTheScreen();
  });

  it("creates a parcelada bill: Parcelas and Parcela atual set its last month", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
    mockCategories();
    const post = jest.spyOn(api, "POST").mockReturnValue(reply(rent));
    const { user, onClose } = await renderSheet();

    await user.type(screen.getByLabelText("Nome"), "Notebook");
    await typeAmount(user, "3", "0", "0", "0", "0");
    await user.type(screen.getByLabelText("Dia do vencimento"), "20");
    await user.press(screen.getByText("Internet"));
    await user.press(screen.getByLabelText("É parcelada"));
    expect(screen.getByTestId("bill-installments")).toHaveTextContent("12");
    await user.press(screen.getByRole("button", { name: "Menos parcelas" }));
    await user.press(screen.getByRole("button", { name: "Menos parcelas" }));
    await user.press(screen.getByRole("button", { name: "Próxima parcela" }));
    await user.press(screen.getByRole("button", { name: "Próxima parcela" }));
    expect(screen.getByText("Parcela 3 de 10 · até jun 2027")).toBeOnTheScreen();
    expect(screen.queryByText("Pausar conta")).not.toBeOnTheScreen();
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/bills", {
      body: {
        name: "Notebook",
        amount: "300.00",
        due_day: 20,
        category_id: "id-Internet",
        installments: 10,
        last_month: "2027-06-01",
      },
    });
    jest.useRealTimers();
  });

  it("keeps Parcela atual within Parcelas", async () => {
    mockCategories();
    const { user } = await renderSheet({ ...rent, installments: 2, last_month: "2099-01-01" });

    expect(screen.getByLabelText("É parcelada")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Próxima parcela" }));
    await user.press(screen.getByRole("button", { name: "Próxima parcela" }));

    expect(screen.getByTestId("bill-current")).toHaveTextContent("2");
  });

  it("leaves a parcelada's plan alone when only its name changes", async () => {
    mockCategories();
    const patch = jest.spyOn(api, "PATCH").mockReturnValue(reply(rent));
    const { user, onClose } = await renderSheet({ ...rent, installments: 10, last_month: "2027-06-01" });

    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith(
      ...patchOf({ name: "Aluguel", amount: "1234.56", due_day: 5, category_id: "id-Aluguel" }),
    );
  });

  it("turns a parcelada into a conta fixa by dropping its plan", async () => {
    mockCategories();
    const patch = jest.spyOn(api, "PATCH").mockReturnValue(reply(rent));
    const { user, onClose } = await renderSheet({ ...rent, installments: 10, last_month: "2027-06-01" });

    await user.press(screen.getByLabelText("É parcelada"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith(
      ...patchOf({
        name: "Aluguel",
        amount: "1234.56",
        due_day: 5,
        category_id: "id-Aluguel",
        installments: null,
        last_month: null,
      }),
    );
  });

  it("asks a due day before working out the last parcela", async () => {
    mockCategories();
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    await user.press(screen.getByLabelText("É parcelada"));

    expect(screen.queryByText(/até/)).not.toBeOnTheScreen();
    await user.press(screen.getByText("Salvar"));
    expect(post).not.toHaveBeenCalled();
  });

  it("excludes the bill behind an undo toast, deleting it only when the toast goes", async () => {
    mockCategories();
    const remove = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const { user, onClose } = await renderSheet(rent);

    expect(
      screen.getByText("Sai de todos os meses; os pagamentos já feitos continuam nos lançamentos."),
    ).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Excluir conta de todos os meses" }));

    expect(onClose).toHaveBeenCalled();
    expect(useToastStore.getState().pendingIds.has("bill-1")).toBe(true);
    expect(useToastStore.getState().toast?.message).toBe("Conta fixa excluída");
    expect(remove).not.toHaveBeenCalled();

    await act(async () => useToastStore.getState().toast?.onExpire?.());

    expect(remove).toHaveBeenCalledWith("/api/bills/{id}", { params: { path: { id: "bill-1" } } });
    await waitFor(() => expect(useToastStore.getState().pendingIds.has("bill-1")).toBe(false));
    useToastStore.setState({ toast: null });
  });

  it("brings the bill back on Desfazer without deleting it", async () => {
    mockCategories();
    const remove = jest.spyOn(api, "DELETE");
    const { user } = await renderSheet(rent);

    await user.press(screen.getByRole("button", { name: "Excluir conta de todos os meses" }));
    await act(async () => useToastStore.getState().toast?.onUndo?.());

    expect(useToastStore.getState().pendingIds.has("bill-1")).toBe(false);
    expect(remove).not.toHaveBeenCalled();
    useToastStore.setState({ toast: null });
  });

  it("says so and brings the bill back when the delete fails", async () => {
    mockCategories();
    jest.spyOn(api, "DELETE").mockResolvedValue(refusal);
    const { user } = await renderSheet(rent);

    await user.press(screen.getByRole("button", { name: "Excluir conta de todos os meses" }));
    await act(async () => useToastStore.getState().toast?.onExpire?.());

    await waitFor(() =>
      expect(useToastStore.getState().toast).toMatchObject({
        message: "Não foi possível excluir a conta fixa.",
        tone: "error",
      }),
    );
    expect(useToastStore.getState().pendingIds.has("bill-1")).toBe(false);
    useToastStore.setState({ toast: null });
  });

  it("types Nome and Dia do vencimento at 16 px", async () => {
    mockCategories();
    await renderSheet();

    expect(screen.getByLabelText("Nome")).toHaveProp("className", expect.stringContaining("text-body-lg"));
    expect(screen.getByLabelText("Dia do vencimento")).toHaveProp("className", expect.stringContaining("text-body-lg"));
  });

  it("closes on Fechar", async () => {
    mockCategories();
    const { user, onClose } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Fechar" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("offers a retry when the categories fail to load", async () => {
    mockCategories(true);
    const { user } = await renderSheet(undefined, "Não foi possível carregar as categorias.");

    mockCategories();
    await user.press(screen.getByText("Tentar de novo"));

    expect(await screen.findByText("Internet")).toBeOnTheScreen();
  });
});
