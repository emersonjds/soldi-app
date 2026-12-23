import { act, fireEvent, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { ApiError, api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { showCategoryOptions } from "./category-options";
import { CategoryList } from "./ui";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("./category-options", () => ({ showCategoryOptions: jest.fn() }));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));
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
  icon: "home",
  parent_id: null,
  is_card_group: false,
  is_savings: false,
  ...extra,
});

// soldi-api order: income, bill, daily; each parent then its subcategories.
const categories = [
  category("Freela", "income"),
  category("Salário", "income"),
  category("Cartão", "bill", { is_card_group: true }),
  category("Economia", "bill", { is_savings: true }),
  category("Reserva", "bill", { parent_id: "id-Economia" }),
  category("Moradia", "bill"),
  category("Mercado", "daily"),
  category("Hortifruti", "daily", { parent_id: "id-Mercado" }),
  category("Padaria", "daily", { parent_id: "id-Mercado" }),
  category("Transporte", "daily"),
];

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const mockApi = (reply: Schemas["Category"][] | Error = categories) =>
  jest.spyOn(api, "GET").mockImplementation(() => (reply instanceof Error ? Promise.reject(reply) : ok(reply)));

const renderList = async () => {
  await render(<CategoryList />, { wrapper: createWrapper() });
  return userEvent.setup();
};

const rowNames = () => screen.getAllByTestId("category-row").map((row) => row.props.accessibilityLabel);

const choose = (option: "edit" | "archive") =>
  jest
    .mocked(showCategoryOptions)
    .mockImplementation((_name, actions) => (option === "edit" ? actions.onEdit() : actions.onArchive()));

beforeEach(() => useLockStore.setState({ locked: false }));
afterEach(() => {
  jest.restoreAllMocks();
  useToastStore.setState({ toast: null, pendingIds: new Set() });
});

describe("CategoryList", () => {
  it("groups the categories by kind, cofrinhos under Economia and subcategories under their parent", async () => {
    mockApi();
    await renderList();

    expect(await screen.findByRole("header", { name: "Entrada" })).toBeOnTheScreen();
    // FlashList draws past the first screen in later passes.
    for (const section of ["Conta", "Diário", "Economia"]) {
      expect(await screen.findByRole("header", { name: section })).toBeOnTheScreen();
    }
    expect(rowNames()).toEqual([
      "Freela",
      "Salário",
      "Cartão",
      "Moradia",
      "Mercado",
      "Hortifruti, em Mercado",
      "Padaria, em Mercado",
      "Transporte",
      "Reserva",
    ]);
  });

  it("invites a category in an empty section, with that section's kind", async () => {
    mockApi(categories.filter((candidate) => candidate.kind !== "income"));
    const user = await renderList();

    expect(await screen.findByText("Nenhuma categoria de Entrada.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Criar categoria de Entrada" }));

    expect(router.push).toHaveBeenCalledWith({ pathname: "/categories/new", params: { kind: "income" } });
  });

  it("invites a cofrinho inside Economia when there is none", async () => {
    mockApi(categories.filter((candidate) => candidate.name !== "Reserva"));
    const user = await renderList();

    expect(await screen.findByText("Nenhuma categoria de Economia.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Criar categoria de Economia" }));

    expect(router.push).toHaveBeenCalledWith({ pathname: "/categories/new", params: { parentId: "id-Economia" } });
  });

  it("adds a category from the floating button", async () => {
    mockApi();
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Nova categoria" }));

    expect(router.push).toHaveBeenCalledWith("/categories/new");
  });

  it("shows offline with a retry when the categories fail to load", async () => {
    mockApi(new TypeError("Network request failed"));
    await renderList();

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeOnTheScreen();
  });

  it("refetches the categories on pull to refresh", async () => {
    const get = mockApi();
    await renderList();
    await screen.findByRole("header", { name: "Entrada" });
    get.mockClear();

    await fireEvent(screen.getByTestId("category-list"), "refresh");

    expect(get).toHaveBeenCalledWith("/api/categories");
  });

  it("opens Editar from a row's options", async () => {
    mockApi();
    choose("edit");
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Opções de Mercado" }));

    expect(showCategoryOptions).toHaveBeenCalledWith("Mercado", expect.anything());
    expect(router.push).toHaveBeenCalledWith({ pathname: "/categories/[id]/edit", params: { id: "id-Mercado" } });
  });

  it.each(["edit", "archive"] as const)("ignores %s chosen in a sheet left open over the lock", async (option) => {
    mockApi();
    choose(option);
    const user = await renderList();
    const options = await screen.findByRole("button", { name: "Opções de Mercado" });
    useLockStore.getState().lock();

    await user.press(options);

    expect(showCategoryOptions).toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    expect(useToastStore.getState().toast).toBeNull();
    expect(screen.getByText("Mercado")).toBeOnTheScreen();
  });

  it("leaves the card group without options", async () => {
    mockApi();
    await renderList();

    await screen.findByRole("button", { name: "Opções de Moradia" });

    expect(screen.queryByRole("button", { name: "Opções de Cartão" })).not.toBeOnTheScreen();
  });

  it("hides an excluded category with its subcategories, and Desfazer brings them back", async () => {
    mockApi();
    choose("archive");
    const remove = jest.spyOn(api, "DELETE");
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Opções de Mercado" }));

    expect(useToastStore.getState().toast?.message).toBe("Categoria excluída");
    await waitFor(() => expect(screen.queryByText("Hortifruti")).not.toBeOnTheScreen());
    expect(screen.queryByText("Mercado")).not.toBeOnTheScreen();
    await act(async () => useToastStore.getState().toast?.onUndo?.());

    expect(await screen.findByText("Hortifruti")).toBeOnTheScreen();
    expect(remove).not.toHaveBeenCalled();
  });

  it("archives once the undo toast expires", async () => {
    mockApi();
    choose("archive");
    const remove = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Opções de Transporte" }));
    await act(async () => useToastStore.getState().toast?.onExpire?.());

    expect(remove).toHaveBeenCalledWith("/api/categories/{id}", { params: { path: { id: "id-Transporte" } } });
  });

  it("says under the row why a cofrinho cannot be excluded", async () => {
    mockApi();
    choose("archive");
    jest
      .spyOn(api, "DELETE")
      .mockRejectedValue(new ApiError(422, "Rule", [], "urn:soldi:error:cofrinho-not-empty", "server words"));
    const user = await renderList();

    await user.press(await screen.findByRole("button", { name: "Opções de Reserva" }));
    await act(async () => useToastStore.getState().toast?.onExpire?.());

    expect(await screen.findByText("Esvazie o cofrinho antes de excluir.")).toBeOnTheScreen();
    expect(screen.getByText("Reserva")).toBeOnTheScreen();
  });
});
