import { render, screen, userEvent } from "@testing-library/react-native";

import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { ChangePasswordSheet } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const answer = (status: number, type?: string, errors: { field: string; message: string }[] = []) =>
  jest.spyOn(api, "POST").mockResolvedValue({
    data: undefined,
    error: status === 204 ? undefined : { type, detail: "The server's own words", errors },
    response: new Response(null, { status }),
  });

const renderSheet = async () => {
  const onClose = jest.fn();
  await render(<ChangePasswordSheet onClose={onClose} />, { wrapper: createWrapper() });
  return { onClose, user: userEvent.setup() };
};

const fill = async (user: ReturnType<typeof userEvent.setup>, current: string, next: string) => {
  await user.type(screen.getByLabelText("Senha atual"), current);
  await user.type(screen.getByLabelText("Nova senha"), next);
};

const submit = () => screen.getByRole("button", { name: "Alterar senha" });

beforeEach(() => useToastStore.setState({ toast: null }));
afterEach(() => jest.restoreAllMocks());

describe("ChangePasswordSheet", () => {
  it("offers secure fields with password hints and keeps Alterar senha off until both are filled", async () => {
    const { user } = await renderSheet();

    expect(screen.getByLabelText("Senha atual")).toHaveProp("autoComplete", "current-password");
    expect(screen.getByLabelText("Nova senha")).toHaveProp("autoComplete", "new-password");
    expect(screen.getByLabelText("Nova senha")).toHaveProp("secureTextEntry", true);
    expect(screen.getByText("Pelo menos 8 caracteres")).toBeOnTheScreen();
    expect(submit()).toBeDisabled();

    await user.type(screen.getByLabelText("Senha atual"), "old-secret");
    expect(submit()).toBeDisabled();
  });

  it("changes the password, says so and closes", async () => {
    const post = answer(204);
    const { onClose, user } = await renderSheet();

    await fill(user, "old-secret", "new-secret-1");
    await user.press(submit());

    expect(post).toHaveBeenCalledWith("/api/me/password", {
      body: { current_password: "old-secret", new_password: "new-secret-1" },
    });
    expect(useToastStore.getState().toast?.message).toBe("Senha alterada");
    expect(onClose).toHaveBeenCalled();
  });

  it("refuses a new password under 8 characters without calling the API", async () => {
    const post = answer(204);
    const { onClose, user } = await renderSheet();

    await fill(user, "old-secret", "short");
    await user.press(submit());

    expect(screen.getByText("A senha precisa de pelo menos 8 caracteres")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps the sheet open under Senha atual when the current password is wrong", async () => {
    answer(422, "urn:soldi:error:wrong-password");
    const { onClose, user } = await renderSheet();

    await fill(user, "not-mine", "new-secret-1");
    await user.press(submit());

    expect(await screen.findByText("Senha atual incorreta")).toBeOnTheScreen();
    expect(screen.queryByText("The server's own words")).not.toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says the length rule when the server refuses the new password", async () => {
    answer(422, undefined, [{ field: "password", message: "must have 8 to 128 characters" }]);
    const { user } = await renderSheet();

    await fill(user, "old-secret", "new-secret-1");
    await user.press(submit());

    expect(await screen.findByText("A senha precisa de pelo menos 8 caracteres")).toBeOnTheScreen();
  });

  it("says it could not save when the server cannot be reached", async () => {
    jest.spyOn(api, "POST").mockRejectedValue(new TypeError("Network request failed"));
    const { onClose, user } = await renderSheet();

    await fill(user, "old-secret", "new-secret-1");
    await user.press(submit());

    expect(await screen.findByText("Não foi possível salvar. Tente de novo.")).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });
});
