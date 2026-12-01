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
  const [emailInput, passwordInput] = screen.getAllByDisplayValue("");
  return { emailInput, passwordInput };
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

  it("shows the API detail when the password is wrong", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { detail: "E-mail ou senha incorretos." },
      response: new Response(null, { status: 401 }),
    });
    const { emailInput, passwordInput } = await renderForm();

    await fireEvent.changeText(emailInput, "ana@example.com");
    await fireEvent.changeText(passwordInput, "wrong");
    await fireEvent.press(screen.getByText("Entrar"));

    expect(await screen.findByText("E-mail ou senha incorretos.")).toBeOnTheScreen();
  });

  it("shows the pending label while signing in, then a generic message when the server gives no detail", async () => {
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
    finishSignIn(500);
    await pressing;
    expect(await screen.findByText("Não foi possível entrar. Tente novamente.")).toBeOnTheScreen();
  });
});
