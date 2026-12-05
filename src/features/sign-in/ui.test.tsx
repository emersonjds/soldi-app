import { fireEvent, render, screen } from "@testing-library/react-native";

import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { SignInForm } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const renderForm = async () => {
  await render(<SignInForm />, { wrapper: createWrapper() });
  return { emailInput: screen.getByTestId("sign-in-email"), passwordInput: screen.getByTestId("sign-in-password") };
};

describe("SignInForm", () => {
  afterEach(() => jest.restoreAllMocks());

  it("asks for a valid e-mail and a password before calling the API", async () => {
    const postSpy = jest.spyOn(api, "POST");
    const { emailInput } = await renderForm();

    await fireEvent.changeText(emailInput, "not-an-email");
    await fireEvent.press(screen.getByText("Entrar"));

    expect(await screen.findByText("Informe um e-mail válido")).toBeOnTheScreen();
    expect(screen.getByText("Informe sua senha")).toBeOnTheScreen();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it.each([
    [401, "urn:soldi:error:invalid-credentials", "Email or password is incorrect.", "E-mail ou senha incorretos"],
    [429, "urn:soldi:error:rate-limited", "Too many attempts.", "Muitas tentativas. Espere um pouco e tente de novo."],
  ])("shows the pt-BR message for a %i, never the API detail", async (status, type, detail, message) => {
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { type, title: "Sign-in failed", status, detail },
      response: new Response(null, { status }),
    });
    const { emailInput, passwordInput } = await renderForm();

    await fireEvent.changeText(emailInput, "ana@example.com");
    await fireEvent.changeText(passwordInput, "wrong");
    await fireEvent.press(screen.getByText("Entrar"));

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.queryByText(detail)).not.toBeOnTheScreen();
  });

  it("shows the typed password from the eye button", async () => {
    const { passwordInput } = await renderForm();
    expect(passwordInput).toHaveProp("secureTextEntry", true);

    await fireEvent.press(screen.getByRole("button", { name: "Mostrar senha" }));

    expect(screen.getByTestId("sign-in-password")).toHaveProp("secureTextEntry", false);
  });

  it("gives both fields the 16 px body scale and the stronger input border", async () => {
    const { emailInput, passwordInput } = await renderForm();

    for (const input of [emailInput, passwordInput]) {
      expect(input).toHaveProp("className", expect.stringContaining("text-body-lg"));
      expect(input).toHaveProp("className", expect.stringContaining("border-input"));
    }
  });

  it("shows the pending label while signing in, then the generic message for a server error", async () => {
    let finishSignIn: (status: number) => void = () => undefined;
    jest.spyOn(api, "POST").mockReturnValue(
      new Promise((resolve) => {
        finishSignIn = (status) => resolve({ data: undefined, error: {}, response: new Response(null, { status }) });
      }),
    );
    const { emailInput, passwordInput } = await renderForm();

    await fireEvent.changeText(emailInput, "ana@example.com");
    await fireEvent.changeText(passwordInput, "secret");
    const pressing = fireEvent.press(screen.getByText("Entrar"));

    expect(await screen.findByText("Entrando…")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Entrando…" })).toBeDisabled();
    finishSignIn(500);
    await pressing;
    expect(await screen.findByText("Não foi possível entrar. Tente de novo.")).toBeOnTheScreen();
  });
});
