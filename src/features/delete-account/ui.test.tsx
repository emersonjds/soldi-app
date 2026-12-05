import { render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";

import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { DeleteAccountSheet } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { replace: jest.fn(), dismissAll: jest.fn(), canDismiss: () => false } }));

const deleteAnswers = (status: number, type?: string) =>
  jest.spyOn(api, "DELETE").mockResolvedValue({
    data: undefined,
    error: status === 204 ? undefined : { type, detail: "The server's own words" },
    response: new Response(null, { status }),
  });

const renderSheet = async () => {
  const onClose = jest.fn();
  await render(<DeleteAccountSheet onClose={onClose} />, { wrapper: createWrapper() });
  return { onClose, user: userEvent.setup() };
};

const submit = () => screen.getByRole("button", { name: "Excluir conta" });

afterEach(() => jest.restoreAllMocks());

describe("DeleteAccountSheet", () => {
  it("warns it cannot be undone and keeps Excluir conta off until the password is typed", async () => {
    const { user } = await renderSheet();

    expect(screen.getByText("Apaga sua conta e todos os seus lançamentos. Não dá para desfazer.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Sua senha")).toHaveProp("secureTextEntry", true);
    expect(screen.getByLabelText("Sua senha")).toHaveProp("autoComplete", "current-password");
    expect(submit()).toBeDisabled();

    await user.type(screen.getByLabelText("Sua senha"), "my-password");
    expect(submit()).toBeEnabled();
  });

  it("deletes the account with the password and lands on Entrar", async () => {
    const remove = deleteAnswers(204);
    const { user } = await renderSheet();

    await user.type(screen.getByLabelText("Sua senha"), "my-password");
    await user.press(submit());

    expect(remove).toHaveBeenCalledWith("/api/me", { body: { password: "my-password" } });
    expect(router.replace).toHaveBeenCalledWith("/(auth)/sign-in");
  });

  it("keeps the sheet open with Senha incorreta when the password is wrong", async () => {
    deleteAnswers(422, "urn:soldi:error:wrong-password");
    const { onClose, user } = await renderSheet();

    await user.type(screen.getByLabelText("Sua senha"), "not-mine");
    await user.press(submit());

    expect(await screen.findByText("Senha incorreta")).toBeOnTheScreen();
    expect(screen.queryByText("The server's own words")).not.toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("says it could not delete when the server cannot be reached", async () => {
    jest.spyOn(api, "DELETE").mockRejectedValue(new TypeError("Network request failed"));
    const { user } = await renderSheet();

    await user.type(screen.getByLabelText("Sua senha"), "my-password");
    await user.press(submit());

    expect(await screen.findByText("Não foi possível excluir a conta. Tente de novo.")).toBeOnTheScreen();
  });
});
