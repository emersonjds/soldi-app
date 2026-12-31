import { render, screen, userEvent, waitFor } from "@testing-library/react-native";

import type { Card } from "@/entities/bill/model";
import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { EditCardById, EditCardSheet } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const nubank: Card = {
  id: "card-1",
  category_id: "cards",
  name: "Nubank",
  amount: null,
  due_day: 15,
  closing_day: 8,
  active: true,
  variable: false,
};

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const refusal = (type: string) => ({
  data: undefined,
  error: { detail: "no", status: 422, title: "Unprocessable", type: `urn:soldi:error:${type}` },
  response: new Response(null, { status: 422 }),
});

const renderSheet = async (card?: Card) => {
  const onClose = jest.fn();
  const onDeleted = jest.fn();
  await render(<EditCardSheet card={card} onClose={onClose} onDeleted={onDeleted} />, {
    wrapper: createWrapper(),
  });
  return { onClose, onDeleted, user: userEvent.setup() };
};

const fill = async (user: ReturnType<typeof userEvent.setup>, name: string, closing: string, due: string) => {
  await user.type(screen.getByLabelText("Nome"), name);
  await user.type(screen.getByLabelText("Dia que fecha"), closing);
  await user.type(screen.getByLabelText("Dia que vence"), due);
};

describe("EditCardSheet", () => {
  afterEach(() => jest.restoreAllMocks());

  it("creates a card with its closing and due days and closes", async () => {
    const post = jest.spyOn(api, "POST").mockImplementation(() => ok(nubank));
    const { user, onClose } = await renderSheet();

    expect(screen.getByText("Novo cartão")).toBeOnTheScreen();
    expect(screen.queryByText("Excluir cartão")).not.toBeOnTheScreen();
    await fill(user, "Nubank", "8", "15");
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/bills", { body: { name: "Nubank", closing_day: 8, due_day: 15 } });
  });

  it("hands a new card to onCreated instead of onClose", async () => {
    jest.spyOn(api, "POST").mockImplementation(() => ok(nubank));
    const onClose = jest.fn();
    const onCreated = jest.fn();
    await render(<EditCardSheet onClose={onClose} onDeleted={jest.fn()} onCreated={onCreated} />, {
      wrapper: createWrapper(),
    });
    const user = userEvent.setup();
    await fill(user, "Nubank", "8", "15");
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
  });

  it("asks for a name and rejects days outside 1 to 31", async () => {
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    await fill(user, " ", "32", "0");
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Informe o nome")).toBeOnTheScreen();
    expect(screen.getAllByText("Escolha um dia de 1 a 31")).toHaveLength(2);
    expect(post).not.toHaveBeenCalled();
  });

  it("edits a card prefilled with its fields", async () => {
    const patch = jest
      .spyOn(api, "PATCH")
      .mockResolvedValue({ data: nubank, error: undefined, response: new Response() });
    const { user, onClose } = await renderSheet(nubank);

    expect(screen.getByText("Editar cartão")).toBeOnTheScreen();
    expect(screen.getByLabelText("Nome")).toHaveDisplayValue("Nubank");
    expect(screen.getByLabelText("Dia que fecha")).toHaveDisplayValue("8");
    await user.clear(screen.getByLabelText("Dia que vence"));
    await user.type(screen.getByLabelText("Dia que vence"), "20");
    await user.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith("/api/bills/{id}", {
      params: { path: { id: "card-1" } },
      body: { name: "Nubank", closing_day: 8, due_day: 20 },
    });
  });

  it("keeps the input and says why when the save fails", async () => {
    jest
      .spyOn(api, "PATCH")
      .mockResolvedValueOnce(refusal("bill-limit"))
      .mockResolvedValueOnce(refusal("something-else"));
    const { user, onClose } = await renderSheet(nubank);

    await user.press(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(/^Você chegou ao limite de 300 contas e cartões/)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Não foi possível salvar. Tente de novo.")).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("deletes the card after an inline confirm", async () => {
    const remove = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const { user, onDeleted } = await renderSheet(nubank);

    await user.press(screen.getByRole("button", { name: "Excluir cartão" }));
    expect(screen.getByText("Excluir Nubank?")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText("Excluir Nubank?")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Excluir cartão" }));
    await user.press(screen.getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(remove).toHaveBeenCalledWith("/api/bills/{id}", { params: { path: { id: "card-1" } } });
  });
});

describe("EditCardById", () => {
  afterEach(() => jest.restoreAllMocks());

  it("opens the card of the id, or says it is gone", async () => {
    jest.spyOn(api, "GET").mockImplementation(() => ok([nubank]));
    const onClose = jest.fn();
    const view = await render(<EditCardById id="card-1" onClose={onClose} onDeleted={jest.fn()} />, {
      wrapper: createWrapper(),
    });
    expect(await screen.findByText("Editar cartão")).toBeOnTheScreen();

    await view.rerender(<EditCardById id="card-gone" onClose={onClose} onDeleted={jest.fn()} />);
    expect(await screen.findByText("Conta não encontrada")).toBeOnTheScreen();
  });

  it("leaves on delete before the list refetches, never showing the card gone", async () => {
    const get = jest.spyOn(api, "GET").mockImplementation(() => ok([nubank]));
    jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const onDeleted = jest.fn();
    await render(<EditCardById id="card-1" onClose={jest.fn()} onDeleted={onDeleted} />, { wrapper: createWrapper() });
    const user = userEvent.setup();

    await user.press(await screen.findByRole("button", { name: "Excluir cartão" }));
    get.mockImplementation(() => new Promise(() => undefined));
    await user.press(screen.getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(screen.queryByText("Conta não encontrada")).not.toBeOnTheScreen();
  });
});
