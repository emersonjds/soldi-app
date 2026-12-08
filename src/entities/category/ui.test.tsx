import { act, render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import { useState } from "react";

import type { Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { usePendingPickStore } from "./pending-pick";
import { CategoryChips, CategoryPicker } from "./ui";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

const category = (name: string): Schemas["Category"] => ({
  id: `id-${name}`,
  name,
  kind: "bill",
  color: "cat-3",
  icon: "house",
  is_card_group: false,
  is_savings: false,
});

describe("CategoryChips", () => {
  it("lists the categories and hands back the pressed one", async () => {
    const onSelect = jest.fn();
    await render(
      <CategoryChips
        categories={[category("Aluguel"), category("Internet")]}
        selectedId="id-Aluguel"
        onSelect={onSelect}
      />,
      { wrapper: createWrapper() },
    );

    expect(screen.getByText("Aluguel")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByText("Internet"));

    expect(onSelect).toHaveBeenCalledWith("id-Internet");
  });

  it("lays the categories in one horizontal row and marks the selected one", async () => {
    await render(
      <CategoryChips
        categories={[category("Aluguel"), category("Internet")]}
        selectedId="id-Aluguel"
        onSelect={jest.fn()}
      />,
      { wrapper: createWrapper() },
    );

    expect(screen.getByTestId("category-row")).toHaveProp("horizontal", true);
    expect(screen.getByRole("button", { name: "Aluguel" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Internet" })).not.toBeSelected();
  });
});

const node = (
  name: string,
  kind: Schemas["CategoryKind"],
  extra: Partial<Schemas["Category"]> = {},
): Schemas["Category"] => ({ ...category(name), kind, ...extra });

const family = [
  node("Mercado", "daily"),
  node("Hortifruti", "daily", { parent_id: "id-Mercado" }),
  node("Açougue", "daily", { parent_id: "id-Mercado" }),
  node("Lazer", "daily"),
  node("Veículo", "bill"),
  node("Combustível", "daily", { parent_id: "id-Veículo" }),
  node("Parcela", "bill", { parent_id: "id-Veículo" }),
  node("Aluguel", "bill"),
  node("Cartões", "daily", { is_card_group: true }),
  node("Economia", "bill", { is_savings: true }),
];

const renderPicker = async (selectedId = "", onSelect = jest.fn()) => {
  await render(<CategoryPicker categories={family} kind="daily" selectedId={selectedId} onSelect={onSelect} />, {
    wrapper: createWrapper(),
  });
  return { onSelect, user: userEvent.setup() };
};

describe("CategoryPicker", () => {
  it("rows the kind's top-level categories and keeps the subcategories behind Ver todas", async () => {
    await renderPicker();

    expect(screen.getByRole("button", { name: "Mercado" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Lazer" })).toBeOnTheScreen();
    for (const hidden of ["Hortifruti", "Combustível", "Aluguel", "Cartões", "Economia"]) {
      expect(screen.queryByText(hidden)).not.toBeOnTheScreen();
    }
  });

  it("lists the subcategories grouped under their parents and hands back the picked one", async () => {
    const { onSelect, user } = await renderPicker();

    await user.press(screen.getByRole("link", { name: "Ver todas" }));

    expect(screen.getByRole("button", { name: "Hortifruti" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Açougue" })).toBeOnTheScreen();
    // D26: a parent of another kind heads its group but is never picked.
    expect(screen.getByText("Veículo")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Veículo" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Combustível" })).toBeOnTheScreen();
    expect(screen.queryByText("Parcela")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Hortifruti" }));

    expect(onSelect).toHaveBeenCalledWith("id-Hortifruti");
    expect(screen.queryByPlaceholderText("Buscar categoria")).not.toBeOnTheScreen();
  });

  it("shows a picked subcategory as Parent › Sub with its parent marked", async () => {
    await renderPicker("id-Hortifruti");

    expect(screen.getByText("Mercado › Hortifruti")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Mercado" })).toBeSelected();
  });

  it("searches the list by name, accents ignored, and says when nothing matches", async () => {
    const { user } = await renderPicker();

    await user.press(screen.getByRole("link", { name: "Ver todas" }));
    await user.type(screen.getByPlaceholderText("Buscar categoria"), "acou");

    expect(screen.getByRole("button", { name: "Açougue" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Hortifruti" })).not.toBeOnTheScreen();
    expect(screen.queryByText("Combustível")).not.toBeOnTheScreen();

    await user.clear(screen.getByPlaceholderText("Buscar categoria"));
    await user.type(screen.getByPlaceholderText("Buscar categoria"), "zzz");
    expect(screen.getByText("Nenhuma categoria encontrada.")).toBeOnTheScreen();

    await user.press(screen.getByRole("link", { name: "Ver menos" }));
    expect(screen.queryByPlaceholderText("Buscar categoria")).not.toBeOnTheScreen();
  });

  it("keeps a whole group when its parent matches the search", async () => {
    const { user } = await renderPicker();

    await user.press(screen.getByRole("link", { name: "Ver todas" }));
    await user.type(screen.getByPlaceholderText("Buscar categoria"), "merc");

    expect(screen.getAllByRole("button", { name: "Mercado" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Hortifruti" })).toBeOnTheScreen();
    expect(screen.queryByText("Combustível")).not.toBeOnTheScreen();
  });
});

describe("CategoryPicker › Nova categoria", () => {
  afterEach(() => {
    jest.mocked(router.push).mockClear();
    usePendingPickStore.setState({ pending: null });
  });

  it("opens the create sheet with the picker's kind, asking for the pick back", async () => {
    const { user } = await renderPicker();

    expect(screen.queryByRole("link", { name: "Nova categoria" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Ver todas" }));
    await user.press(screen.getByRole("link", { name: "Nova categoria" }));

    expect(router.push).toHaveBeenCalledWith({ pathname: "/categories/new", params: { kind: "daily", pick: "1" } });
  });

  it("prefills the name with the search, also when nothing matches", async () => {
    const { user } = await renderPicker();

    await user.press(screen.getByRole("link", { name: "Ver todas" }));
    await user.type(screen.getByPlaceholderText("Buscar categoria"), " Farmácia ");
    expect(screen.getByText("Nenhuma categoria encontrada.")).toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Nova categoria" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/categories/new",
      params: { kind: "daily", pick: "1", name: "Farmácia" },
    });
  });

  it("picks the category created for its kind, closes the list and clears the pick", async () => {
    const onSelect = jest.fn();
    const { user } = await renderPicker("", onSelect);
    await user.press(screen.getByRole("link", { name: "Ver todas" }));

    await act(() => usePendingPickStore.getState().offer({ categoryId: "id-Açougue", kind: "daily" }));

    expect(onSelect).toHaveBeenCalledWith("id-Açougue");
    expect(screen.queryByPlaceholderText("Buscar categoria")).not.toBeOnTheScreen();
    expect(usePendingPickStore.getState().pending).toBeNull();
  });

  it("reads a created subcategory as Parent › Sub once picked", async () => {
    const withPharmacy = [...family, node("Saúde", "daily"), node("Farmácia", "daily", { parent_id: "id-Saúde" })];
    const Form = () => {
      const [selectedId, setSelectedId] = useState("");
      return <CategoryPicker categories={withPharmacy} kind="daily" selectedId={selectedId} onSelect={setSelectedId} />;
    };
    await render(<Form />, { wrapper: createWrapper() });

    await act(() => usePendingPickStore.getState().offer({ categoryId: "id-Farmácia", kind: "daily" }));

    expect(screen.getByText("Saúde › Farmácia")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Saúde" })).toBeSelected();
  });

  it("ignores a category created for another kind", async () => {
    const onSelect = jest.fn();
    await renderPicker("", onSelect);

    await act(() => usePendingPickStore.getState().offer({ categoryId: "id-Aluguel", kind: "bill" }));

    expect(onSelect).not.toHaveBeenCalled();
    expect(usePendingPickStore.getState().pending).toEqual({ categoryId: "id-Aluguel", kind: "bill" });
  });
});
