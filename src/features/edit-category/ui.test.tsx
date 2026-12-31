import { render, screen, userEvent, waitFor, within } from "@testing-library/react-native";

import { ApiError, api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { EditCategoryById, EditCategorySheet } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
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
  icon: "shopping-cart",
  parent_id: null,
  is_card_group: false,
  is_savings: false,
  ...extra,
});

const salary = category("Salário", "income", { color: "cat-1" });
const housing = category("Moradia", "bill", { color: "cat-5", icon: "home" });
const savings = category("Economia", "bill", { is_savings: true, color: "cat-2" });
const reserve = category("Reserva", "bill", { parent_id: "id-Economia", color: "cat-2" });
const market = category("Mercado", "daily");
const produce = category("Hortifruti", "daily", { parent_id: "id-Mercado" });
const categories = [salary, housing, savings, reserve, market, produce];

const reply = <Data,>(data: Data, status = 200) =>
  Promise.resolve({ data, error: undefined, response: new Response(null, { status }) });

const mockApi = () => jest.spyOn(api, "GET").mockImplementation(() => reply(categories));

const renderSheet = async (props: Partial<Parameters<typeof EditCategorySheet>[0]> = {}) => {
  const onClose = jest.fn();
  await render(<EditCategorySheet onClose={onClose} {...props} />, { wrapper: createWrapper() });
  return { onClose, user: userEvent.setup() };
};

const previewClassName = (icon: string) => {
  const preview = screen.getByRole("radio", { name: `Ícone ${icon}` });
  let node = within(preview).getByTestId("category-glyph", { includeHiddenElements: true }).parent;
  while (node && !String(node.props.className ?? "").includes("bg-")) node = node.parent;
  return node?.props.className;
};

afterEach(() => jest.restoreAllMocks());

describe("EditCategorySheet", () => {
  it("creates a category with its kind and icon, and no color", async () => {
    mockApi();
    const post = jest.spyOn(api, "POST").mockImplementation(() => reply(housing, 201));
    const { onClose, user } = await renderSheet();

    expect(screen.getByRole("header", { name: "Nova categoria" })).toBeOnTheScreen();
    await user.type(screen.getByLabelText("Nome"), "Pets");
    await user.press(screen.getByText("Conta"));
    await user.press(screen.getByRole("radio", { name: "Ícone paw-print" }));
    expect(screen.queryByText("Cor")).not.toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: /^Cor / })).not.toBeOnTheScreen();
    expect(previewClassName("paw-print")).toContain("bg-muted-foreground");
    await user.press(screen.getByText("Criar"));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/categories", {
        body: { name: "Pets", kind: "bill", icon: "paw-print" },
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("creates a category when every color is in use", async () => {
    const everyColor = Array.from({ length: 24 }, (_, index) =>
      category(`Categoria ${index + 1}`, "daily", { color: `cat-${index + 1}` }),
    );
    jest.spyOn(api, "GET").mockImplementation(() => reply(everyColor));
    const post = jest.spyOn(api, "POST").mockImplementation(() => reply(market, 201));
    const { user } = await renderSheet();

    await user.type(screen.getByLabelText("Nome"), "Pets");
    await user.press(screen.getByText("Criar"));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/categories", {
        body: { name: "Pets", kind: "daily", icon: "circle-dashed" },
      }),
    );
  });

  it("previews a top-level category in its stored color", async () => {
    mockApi();
    await renderSheet({ category: housing });

    expect(previewClassName("home")).toContain("bg-cat-5");
    expect(screen.queryByText("Cor")).not.toBeOnTheScreen();
  });

  it("creates a subcategory in its parent's kind, previewed in its parent's color", async () => {
    mockApi();
    const post = jest.spyOn(api, "POST").mockImplementation(() => reply(produce, 201));
    const { user } = await renderSheet();

    await user.press(screen.getByText("Subcategoria"));
    await user.type(screen.getByLabelText("Nome"), "Feira");
    await user.press(await screen.findByRole("button", { name: "Mercado" }));

    expect(screen.getByText("Usa a cor de Mercado")).toBeOnTheScreen();
    expect(previewClassName("circle-dashed")).toContain("bg-cat-3");
    expect(screen.queryByText("Tipo")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Hortifruti" })).not.toBeOnTheScreen();
    await user.press(screen.getByText("Criar"));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/categories", {
        body: { name: "Feira", kind: "daily", icon: "circle-dashed", parent_id: "id-Mercado" },
      }),
    );
  });

  it("asks for a parent before creating a subcategory", async () => {
    mockApi();
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    await user.press(screen.getByText("Subcategoria"));
    await user.type(screen.getByLabelText("Nome"), "Feira");
    await user.press(screen.getByText("Criar"));

    expect(await screen.findByText("Escolha onde ela fica")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("opens inside Economia to create a cofrinho", async () => {
    mockApi();
    const post = jest.spyOn(api, "POST").mockImplementation(() => reply(reserve, 201));
    const { user } = await renderSheet({ initialParentId: "id-Economia" });

    await user.type(screen.getByLabelText("Nome"), "Viagem");
    expect(await screen.findByText("Usa a cor de Economia")).toBeOnTheScreen();
    await user.press(screen.getByText("Criar"));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/categories", {
        body: { name: "Viagem", kind: "bill", icon: "circle-dashed", parent_id: "id-Economia" },
      }),
    );
  });

  it("prefills the name and hands the created category back before closing", async () => {
    mockApi();
    const pharmacy = category("Farmácia", "daily", { parent_id: "id-Mercado" });
    const post = jest.spyOn(api, "POST").mockImplementation(() => reply(pharmacy, 201));
    const onSaved = jest.fn();
    const { onClose, user } = await renderSheet({ initialKind: "daily", initialName: "Farmácia", onSaved });

    expect(screen.getByLabelText("Nome")).toHaveDisplayValue("Farmácia");
    await user.press(screen.getByText("Subcategoria"));
    await user.press(await screen.findByRole("button", { name: "Mercado" }));
    await user.press(screen.getByText("Criar"));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(pharmacy));
    expect(post).toHaveBeenCalledWith("/api/categories", {
      body: { name: "Farmácia", kind: "daily", icon: "circle-dashed", parent_id: "id-Mercado" },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("creates a subcategory in the kind it was opened for when its parent is an outflow too", async () => {
    mockApi();
    const post = jest.spyOn(api, "POST").mockImplementation(() => reply(produce, 201));
    const { user } = await renderSheet({ initialKind: "daily" });

    await user.press(screen.getByText("Subcategoria"));
    await user.type(screen.getByLabelText("Nome"), "Condomínio");
    await user.press(await screen.findByRole("button", { name: "Moradia" }));
    await user.press(screen.getByText("Criar"));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/categories", {
        body: { name: "Condomínio", kind: "daily", icon: "circle-dashed", parent_id: "id-Moradia" },
      }),
    );
  });

  it("hands nothing back when closed without saving", async () => {
    mockApi();
    const onSaved = jest.fn();
    const { onClose, user } = await renderSheet({ onSaved });

    await user.press(screen.getByRole("button", { name: "Fechar" }));

    expect(onClose).toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("asks for a name", async () => {
    mockApi();
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    await user.press(screen.getByText("Criar"));

    expect(await screen.findByText("Informe o nome")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("sends only what changed when editing", async () => {
    mockApi();
    const patch = jest.spyOn(api, "PATCH").mockReturnValue(reply(market));
    const { onClose, user } = await renderSheet({ category: market });

    expect(screen.getByRole("header", { name: "Editar categoria" })).toBeOnTheScreen();
    await user.clear(screen.getByLabelText("Nome"));
    await user.type(screen.getByLabelText("Nome"), "Feira");
    await user.press(screen.getByText("Conta"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith("/api/categories/{id}", {
        params: { path: { id: "id-Mercado" } },
        body: { name: "Feira", kind: "bill" },
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("moves a subcategory to the top level", async () => {
    mockApi();
    const patch = jest.spyOn(api, "PATCH").mockReturnValue(reply(produce));
    const { user } = await renderSheet({ category: produce });

    await user.press(screen.getByText("Categoria"));
    await user.press(screen.getByText("Salvar"));

    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith("/api/categories/{id}", {
        params: { path: { id: "id-Hortifruti" } },
        body: { parent_id: null },
      }),
    );
  });

  it("keeps an income category's kind", async () => {
    mockApi();
    await renderSheet({ category: salary });

    expect(screen.queryByText("Tipo")).not.toBeOnTheScreen();
  });

  it("keeps a cofrinho inside Economia", async () => {
    mockApi();
    await renderSheet({ category: reserve });

    await waitFor(() => expect(screen.queryByText("Subcategoria")).not.toBeOnTheScreen());
    expect(screen.queryByText("Dentro de")).not.toBeOnTheScreen();
  });

  it("says a name is taken in fixed copy and keeps the sheet", async () => {
    mockApi();
    jest
      .spyOn(api, "POST")
      .mockRejectedValue(new ApiError(409, "Conflict", [], "urn:soldi:error:duplicate-name", "server words"));
    const { onClose, user } = await renderSheet();

    await user.type(screen.getByLabelText("Nome"), "Mercado");
    await user.press(screen.getByText("Criar"));

    expect(await screen.findByText("Já existe uma categoria com esse nome.")).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says any other refusal in fixed copy", async () => {
    mockApi();
    jest
      .spyOn(api, "PATCH")
      .mockRejectedValue(new ApiError(422, "Rule", [], "urn:soldi:error:category-has-entries", "server words"));
    const { user } = await renderSheet({ category: market });

    await user.press(screen.getByText("Subcategoria"));
    await user.press(await screen.findByRole("button", { name: "Economia" }));
    await user.press(screen.getByText("Salvar"));

    expect(await screen.findByText("Tem lançamentos: não dá para mover para Economia.")).toBeOnTheScreen();
  });
});

describe("EditCategoryById", () => {
  it("edits the category of the id", async () => {
    mockApi();
    await render(<EditCategoryById id="id-Mercado" onClose={jest.fn()} />, { wrapper: createWrapper() });

    expect(await screen.findByDisplayValue("Mercado")).toBeOnTheScreen();
  });

  it("says a missing category is gone and closes", async () => {
    mockApi();
    const onClose = jest.fn();
    await render(<EditCategoryById id="id-gone" onClose={onClose} />, { wrapper: createWrapper() });

    expect(await screen.findByText("Categoria não encontrada")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("retries when the categories fail to load", async () => {
    jest.spyOn(api, "GET").mockRejectedValue(new TypeError("Network request failed"));
    await render(<EditCategoryById id="id-Mercado" onClose={jest.fn()} />, { wrapper: createWrapper() });

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
  });
});
