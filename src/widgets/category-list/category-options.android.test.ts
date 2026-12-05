import { Alert } from "react-native";

// The jest-expo preset resolves `./category-options` to the iOS file; the extension reaches the Alert fallback.
const { showCategoryOptions } = jest.requireActual<typeof import("./category-options")>("./category-options.ts");

afterEach(() => jest.restoreAllMocks());

describe("showCategoryOptions (Alert fallback)", () => {
  it("offers Editar and Excluir", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const actions = { onEdit: jest.fn(), onArchive: jest.fn() };

    showCategoryOptions("Mercado", actions);

    const [title, , buttons] = alert.mock.calls[0];
    expect(title).toBe("Mercado");
    expect(buttons?.map((button) => button.text)).toEqual(["Cancelar", "Editar", "Excluir"]);
    buttons?.find((button) => button.text === "Editar")?.onPress?.();
    buttons?.find((button) => button.text === "Excluir")?.onPress?.();
    expect(actions.onEdit).toHaveBeenCalledTimes(1);
    expect(actions.onArchive).toHaveBeenCalledTimes(1);
  });
});
