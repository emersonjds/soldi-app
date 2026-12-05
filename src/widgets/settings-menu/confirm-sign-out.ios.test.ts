import * as ReactNative from "react-native";

import { confirmSignOut } from "./confirm-sign-out";

const sheetAnswers = (index: number) =>
  jest
    .spyOn(ReactNative.ActionSheetIOS, "showActionSheetWithOptions")
    .mockImplementation((_options, callback) => callback(index));

afterEach(() => jest.restoreAllMocks());

describe("confirmSignOut", () => {
  it("asks Sair da conta? and signs out on Sair", () => {
    const sheet = sheetAnswers(0);
    const signOut = jest.fn();

    confirmSignOut(signOut);

    expect(sheet.mock.calls[0][0]).toMatchObject({ title: "Sair da conta?", options: ["Sair", "Cancelar"] });
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("stays signed in on Cancelar", () => {
    sheetAnswers(1);
    const signOut = jest.fn();

    confirmSignOut(signOut);

    expect(signOut).not.toHaveBeenCalled();
  });
});
