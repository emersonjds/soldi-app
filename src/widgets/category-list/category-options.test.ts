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

  describe("when the app leaves the foreground", () => {
    const actions = { onEdit: jest.fn(), onArchive: jest.fn() };
    let changeAppState: (status: ReactNative.AppStateStatus) => void;
    let dismiss: jest.SpyInstance;
    const remove = jest.fn();

    beforeEach(() => {
      remove.mockClear();
      jest.spyOn(ReactNative.AppState, "addEventListener").mockImplementation((_type, listener) => {
        changeAppState = listener;
        return { remove };
      });
      dismiss = jest.spyOn(ReactNative.ActionSheetIOS, "dismissActionSheet").mockImplementation(() => undefined);
    });

    it("dismisses the open sheet and stops listening", () => {
      jest.spyOn(ReactNative.ActionSheetIOS, "showActionSheetWithOptions").mockImplementation(() => undefined);
      showCategoryOptions("Mercado", actions);

      changeAppState("active");
      expect(dismiss).not.toHaveBeenCalled();
      changeAppState("inactive");

      expect(dismiss).toHaveBeenCalledTimes(1);
      expect(remove).toHaveBeenCalledTimes(1);
    });

    it("stops listening once an option is chosen", () => {
      sheetAnswers(2);

      showCategoryOptions("Mercado", actions);

      expect(remove).toHaveBeenCalledTimes(1);
      expect(dismiss).not.toHaveBeenCalled();
    });
  });

  it("does nothing on Cancelar", () => {
    sheetAnswers(2);
    const actions = { onEdit: jest.fn(), onArchive: jest.fn() };

    showCategoryOptions("Mercado", actions);

    expect(actions.onEdit).not.toHaveBeenCalled();
    expect(actions.onArchive).not.toHaveBeenCalled();
  });
});
