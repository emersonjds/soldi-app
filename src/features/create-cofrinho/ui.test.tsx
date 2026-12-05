import { fireEvent, render, screen, userEvent, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { CreateCofrinhoSheet } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const economia: Schemas["Category"] = {
  id: "economia",
  name: "Economia",
  kind: "bill",
  icon: "piggy-bank",
  color: "cat-3",
  parent_id: null,
  is_savings: true,
  is_card_group: false,
};
const housing: Schemas["Category"] = { ...economia, id: "housing", name: "Moradia", is_savings: false };
const created = {
  data: { ...economia, id: "cof-new" },
  error: undefined,
  response: new Response(null, { status: 201 }),
};

const renderSheet = async (categories: Schemas["Category"][] | Error = [housing, economia]) => {
  jest
    .spyOn(api, "GET")
    .mockImplementation(() =>
      categories instanceof Error
        ? Promise.reject(categories)
        : Promise.resolve({ data: categories, error: undefined, response: new Response(null, { status: 200 }) }),
    );
  const onClose = jest.fn();
  await render(<CreateCofrinhoSheet onClose={onClose} />, { wrapper: createWrapper() });
  return { onClose, user: userEvent.setup() };
};

describe("CreateCofrinhoSheet", () => {
  afterEach(() => jest.restoreAllMocks());

  it("creates a cofrinho under Economia with a goal and the last day of the chosen month", async () => {
    const post = jest.spyOn(api, "POST").mockResolvedValue(created);
    const { user, onClose } = await renderSheet();

    expect(screen.getByText("Novo cofrinho")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Nome"), "  Viagem ");
    for (const digit of "400000") await user.press(screen.getByText(digit));
    await user.press(screen.getByRole("button", { name: "Escolher mês" }));
    expect(screen.getByText("novembro de 2027")).toBeOnTheScreen();
    await user.press(screen.getByLabelText("Mês anterior"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Criar" })).toBeEnabled());
    await user.press(screen.getByRole("button", { name: "Criar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/categories", {
      body: { name: "Viagem", kind: "bill", parent_id: "economia", target: "4000.00", deadline: "2027-10-31" },
    });
  });

  it("creates a cofrinho with no goal and no deadline", async () => {
    const post = jest.spyOn(api, "POST").mockResolvedValue(created);
    const { user } = await renderSheet();

    await fireEvent.changeText(screen.getByLabelText("Nome"), "Reserva");
    await user.press(screen.getByRole("button", { name: "Escolher mês" }));
    await user.press(screen.getByRole("button", { name: "Sem prazo" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Criar" })).toBeEnabled());
    await user.press(screen.getByRole("button", { name: "Criar" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/categories", {
        body: { name: "Reserva", kind: "bill", parent_id: "economia", target: null, deadline: null },
      }),
    );
  });

  it("asks for a name", async () => {
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    await waitFor(() => expect(screen.getByRole("button", { name: "Criar" })).toBeEnabled());
    await user.press(screen.getByRole("button", { name: "Criar" }));

    expect(await screen.findByText("Informe o nome")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("keeps the sheet with the fixed copy when the save fails", async () => {
    jest.spyOn(api, "POST").mockRejectedValue(new TypeError("Network request failed"));
    const { user, onClose } = await renderSheet();

    await fireEvent.changeText(screen.getByLabelText("Nome"), "Viagem");
    await waitFor(() => expect(screen.getByRole("button", { name: "Criar" })).toBeEnabled());
    await user.press(screen.getByRole("button", { name: "Criar" }));

    expect(await screen.findByText("Não foi possível salvar. Tente de novo.")).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says the name is taken when the API refuses a duplicate", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { status: 409, title: "Conflict", detail: "x", type: "urn:soldi:error:duplicate-name" },
      response: new Response(null, { status: 409 }),
    });
    const { user, onClose } = await renderSheet();

    await fireEvent.changeText(screen.getByLabelText("Nome"), "Viagem");
    await waitFor(() => expect(screen.getByRole("button", { name: "Criar" })).toBeEnabled());
    await user.press(screen.getByRole("button", { name: "Criar" }));

    expect(await screen.findByText("Já existe um cofrinho com esse nome.")).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("refuses a goal month that already passed", async () => {
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    await fireEvent.changeText(screen.getByLabelText("Nome"), "Viagem");
    await user.press(screen.getByRole("button", { name: "Escolher mês" }));
    for (let step = 0; step < 13; step += 1) await user.press(screen.getByLabelText("Mês anterior"));
    expect(screen.getByText("outubro de 2026")).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByRole("button", { name: "Criar" })).toBeEnabled());
    await user.press(screen.getByRole("button", { name: "Criar" }));

    expect(await screen.findByText("Escolha este mês ou um mês futuro.")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("keeps Criar off and offers a retry when the categories cannot load", async () => {
    await renderSheet(new TypeError("Network request failed"));

    expect(await screen.findByText("Não foi possível carregar as categorias.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Criar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeOnTheScreen();
  });
});
