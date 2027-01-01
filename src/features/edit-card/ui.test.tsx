import { render, screen, userEvent, waitFor } from "@testing-library/react-native";

import type { Card } from "@/entities/bill/model";
import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { EditCardById, EditCardSheet } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => "__Host-soldi_session=abc"),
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

const LIMIT = "Limite (opcional)";
const DAYS_HINT = "Vale também para compras já anotadas. Faturas que já saíram podem mudar, e o Saldo junto.";

const withCards = () => jest.spyOn(api, "GET").mockImplementation(() => ok({ features: ["cards"] }));

const withoutCards = () => jest.spyOn(api, "GET").mockImplementation(() => ok({ features: [] }));

describe("EditCardSheet closing-day hint", () => {
  afterEach(() => jest.restoreAllMocks());

  it("tells everyone editing a card that its days also move purchases already noted", async () => {
    withoutCards();
    await renderSheet(nubank);

    expect(screen.getByText(DAYS_HINT)).toBeOnTheScreen();
  });

  it("stays out of a new card", async () => {
    withCards();
    await renderSheet();

    expect(await screen.findByLabelText(LIMIT)).toBeOnTheScreen();
    expect(screen.queryByText(DAYS_HINT)).not.toBeOnTheScreen();
  });
});

describe("EditCardSheet limit", () => {
  afterEach(() => jest.restoreAllMocks());

  const save = async (user: ReturnType<typeof userEvent.setup>, onClose: jest.Mock) => {
    await user.press(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  };

  it.each([
    ["500000", "5.000,00", "5000.00"],
    ["5", "0,05", "0.05"],
    ["9999999999991", "9.999.999.999,99", "9999999999.99"],
    ["0", "", null],
    ["", "", null],
  ])("creates a card with the digits %p shown as %p and sent as %p", async (typed, shown, sent) => {
    withCards();
    const post = jest.spyOn(api, "POST").mockImplementation(() => ok(nubank));
    const { user, onClose } = await renderSheet();
    const limit = await screen.findByLabelText(LIMIT);
    expect(limit).toHaveProp("placeholder", "Ex.: 5.000,00");
    expect(screen.getByText("Só um lembrete. O Soldi não calcula quanto sobra.")).toBeOnTheScreen();

    await fill(user, "Nubank", "8", "15");
    if (typed) await user.type(limit, typed);
    expect(screen.getByLabelText(LIMIT)).toHaveDisplayValue(shown);
    await save(user, onClose);

    expect(post).toHaveBeenCalledWith("/api/bills", {
      body: { name: "Nubank", closing_day: 8, due_day: 15, credit_limit: sent, network: null },
    });
  });

  it("prefills the saved limit, leaves it out of an edit that did not touch it and clears it when emptied", async () => {
    withCards();
    const patch = jest
      .spyOn(api, "PATCH")
      .mockResolvedValue({ data: nubank, error: undefined, response: new Response() });
    const { user, onClose } = await renderSheet({ ...nubank, credit_limit: "5000.00" });

    expect(await screen.findByLabelText(LIMIT)).toHaveDisplayValue("5.000,00");
    await save(user, onClose);
    expect(patch.mock.lastCall?.[1]).not.toHaveProperty("body.credit_limit");

    onClose.mockClear();
    await user.clear(screen.getByLabelText(LIMIT));
    await save(user, onClose);
    expect(patch.mock.lastCall?.[1]).toHaveProperty("body.credit_limit", null);
  });

  it("leaves the limit out of the sheet and of both requests without the feature", async () => {
    withoutCards();
    const post = jest.spyOn(api, "POST").mockImplementation(() => ok(nubank));
    const patch = jest
      .spyOn(api, "PATCH")
      .mockResolvedValue({ data: nubank, error: undefined, response: new Response() });
    const creating = await renderSheet();
    expect(screen.queryByLabelText(LIMIT)).not.toBeOnTheScreen();
    await fill(creating.user, "Nubank", "8", "15");
    await save(creating.user, creating.onClose);
    expect(post.mock.lastCall?.[1]).not.toHaveProperty("body.credit_limit");
    await screen.unmount();

    const editing = await renderSheet({ ...nubank, credit_limit: "5000.00" });
    expect(screen.queryByLabelText(LIMIT)).not.toBeOnTheScreen();
    await save(editing.user, editing.onClose);
    expect(patch.mock.lastCall?.[1]).not.toHaveProperty("body.credit_limit");
  });
});

describe("EditCardSheet bandeira", () => {
  afterEach(() => jest.restoreAllMocks());

  const save = async (user: ReturnType<typeof userEvent.setup>, onClose: jest.Mock) => {
    await user.press(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  };

  it("offers the five networks and Nenhuma, picked on a new card, and sends the chosen one", async () => {
    withCards();
    const post = jest.spyOn(api, "POST").mockImplementation(() => ok(nubank));
    const { user, onClose } = await renderSheet();

    expect(await screen.findByText("Bandeira (opcional)")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Nenhuma" })).toBeSelected();
    for (const name of ["Mastercard", "Visa", "Elo", "American Express", "Hipercard"])
      expect(screen.getByRole("button", { name })).not.toBeSelected();

    await fill(user, "Nubank", "8", "15");
    await user.press(screen.getByRole("button", { name: "American Express" }));
    expect(screen.getByRole("button", { name: "American Express" })).toBeSelected();
    await save(user, onClose);

    expect(post.mock.lastCall?.[1]).toHaveProperty("body.network", "amex");
  });

  it("prefills the saved network, leaves it out of an edit that did not touch it and clears it with Nenhuma", async () => {
    withCards();
    const patch = jest
      .spyOn(api, "PATCH")
      .mockResolvedValue({ data: nubank, error: undefined, response: new Response() });
    const { user, onClose } = await renderSheet({ ...nubank, network: "visa" });

    expect(await screen.findByRole("button", { name: "Visa" })).toBeSelected();
    await save(user, onClose);
    expect(patch.mock.lastCall?.[1]).not.toHaveProperty("body.network");

    onClose.mockClear();
    await user.press(screen.getByRole("button", { name: "Nenhuma" }));
    await save(user, onClose);
    expect(patch.mock.lastCall?.[1]).toHaveProperty("body.network", null);
  });

  it("leaves the network out of the sheet and of the request without the feature", async () => {
    withoutCards();
    const post = jest.spyOn(api, "POST").mockImplementation(() => ok(nubank));
    const { user, onClose } = await renderSheet();

    expect(screen.queryByText("Bandeira (opcional)")).not.toBeOnTheScreen();
    await fill(user, "Nubank", "8", "15");
    await save(user, onClose);
    expect(post.mock.lastCall?.[1]).not.toHaveProperty("body.network");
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
