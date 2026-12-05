import { fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";

import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { CategoryList } from "./ui";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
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

afterEach(() => jest.restoreAllMocks());

describe("CategoryList", () => {
  it("groups the categories by kind, cofrinhos under Economia and subcategories under their parent", async () => {
    mockApi();
    await renderList();

    expect(await screen.findByRole("header", { name: "Entrada" })).toBeOnTheScreen();
    for (const section of ["Conta", "Diário", "Economia"]) {
      expect(screen.getByRole("header", { name: section })).toBeOnTheScreen();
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
});
