import * as ReactNative from "react-native";

import { showCategoryOptions } from "./category-options";

const sheetAnswers = (index: number) =>
  jest
    .spyOn(ReactNative.ActionSheetIOS, "showActionSheetWithOptions")
    .mockImplementation((_options, callback) => callback(index));

afterEach(() => jest.restoreAllMocks());

describe("showCategoryOptions", () => {
  it.each([
    [0, "onEdit"],
    [1, "onArchive"],
  ] as const)("answers option %i with %s", (index, action) => {
    const sheet = sheetAnswers(index);
    const actions = { onEdit: jest.fn(), onArchive: jest.fn() };

    showCategoryOptions("Mercado", actions);

    expect(sheet.mock.calls[0][0]).toMatchObject({ title: "Mercado", options: ["Editar", "Excluir", "Cancelar"] });
    expect(actions[action]).toHaveBeenCalledTimes(1);
  });

  it("does nothing on Cancelar", () => {
    sheetAnswers(2);
    const actions = { onEdit: jest.fn(), onArchive: jest.fn() };

    showCategoryOptions("Mercado", actions);

    expect(actions.onEdit).not.toHaveBeenCalled();
    expect(actions.onArchive).not.toHaveBeenCalled();
  });
});
