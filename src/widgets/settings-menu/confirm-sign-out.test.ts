import { Alert } from "react-native";

// The jest-expo preset resolves `./confirm-sign-out` to the iOS file; the extension reaches the Alert fallback.
const { confirmSignOut } = jest.requireActual<typeof import("./confirm-sign-out")>("./confirm-sign-out.ts");

afterEach(() => jest.restoreAllMocks());

describe("confirmSignOut (Alert fallback)", () => {
  it("asks Sair da conta? and signs out on Sair", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const signOut = jest.fn();

    confirmSignOut(signOut);

    const [title, , buttons] = alert.mock.calls[0];
    expect(title).toBe("Sair da conta?");
    expect(buttons?.map((button) => button.text)).toEqual(["Cancelar", "Sair"]);
    buttons?.find((button) => button.text === "Sair")?.onPress?.();
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
