import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { SignUpForm } from "./ui";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), dismissTo: jest.fn() } }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const submitButton = () => screen.getByRole("button", { name: "Criar conta" });

const renderForm = async () => {
  await render(<SignUpForm />, { wrapper: createWrapper() });
  return {
    nameInput: screen.getByTestId("sign-up-name"),
    emailInput: screen.getByTestId("sign-up-email"),
    passwordInput: screen.getByTestId("sign-up-password"),
    confirmationInput: screen.getByTestId("sign-up-password-confirmation"),
  };
};

const fillValidForm = async () => {
  const inputs = await renderForm();
  await fireEvent.changeText(inputs.nameInput, "Ana");
  await fireEvent.changeText(inputs.emailInput, "ana@example.com");
  await fireEvent.changeText(inputs.passwordInput, "secret12");
  await fireEvent.changeText(inputs.confirmationInput, "secret12");
  return inputs;
};

const answerWith = (status: number, type?: string, detail = "Server detail.") =>
  jest.spyOn(api, "POST").mockResolvedValue({
    data: undefined,
    error: { type, title: "Failed", status, detail },
    response: new Response(null, { status }),
  });

describe("SignUpForm", () => {
  afterEach(() => jest.restoreAllMocks());

  it("asks for a name, a valid e-mail and an 8-character password before calling the API", async () => {
    const postSpy = jest.spyOn(api, "POST");
    const { emailInput, passwordInput } = await renderForm();
    expect(screen.getByText("Pelo menos 8 caracteres")).toBeOnTheScreen();

    await fireEvent.changeText(emailInput, "not-an-email");
    await fireEvent.changeText(passwordInput, "short");
    await fireEvent.press(submitButton());

    expect(await screen.findByText("Informe seu nome")).toBeOnTheScreen();
    expect(screen.getByText("E-mail inválido")).toBeOnTheScreen();
    expect(screen.getByText("A senha precisa de pelo menos 8 caracteres")).toBeOnTheScreen();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it("fills from the keyboard: name, e-mail and new-password autocomplete, the last field submits", async () => {
    const postSpy = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: undefined, error: {}, response: new Response(null, { status: 500 }) });
    const { nameInput, emailInput, passwordInput, confirmationInput } = await fillValidForm();

    expect(nameInput).toHaveProp("autoComplete", "name");
    expect(nameInput).toHaveProp("returnKeyType", "next");
    expect(emailInput).toHaveProp("autoComplete", "email");
    expect(emailInput).toHaveProp("keyboardType", "email-address");
    expect(passwordInput).toHaveProp("autoComplete", "new-password");
    expect(passwordInput).toHaveProp("secureTextEntry", true);
    expect(passwordInput).toHaveProp("returnKeyType", "next");
    expect(confirmationInput).toHaveProp("autoComplete", "new-password");
    expect(confirmationInput).toHaveProp("textContentType", "newPassword");
    expect(confirmationInput).toHaveProp("secureTextEntry", true);
    await fireEvent(nameInput, "submitEditing");
    await fireEvent(emailInput, "submitEditing");
    await fireEvent(passwordInput, "submitEditing");
    expect(postSpy).not.toHaveBeenCalled();
    await fireEvent(confirmationInput, "submitEditing");

    expect(await screen.findByText("Não foi possível criar a conta. Tente de novo.")).toBeOnTheScreen();
    expect(postSpy).toHaveBeenCalledWith("/api/auth/sign-up", {
      body: { name: "Ana", email: "ana@example.com", password: "secret12" },
    });
  });

  it("says the passwords do not match when Confirmar senha loses focus", async () => {
    const { confirmationInput } = await fillValidForm();

    await fireEvent.changeText(confirmationInput, "secret13");
    await fireEvent(confirmationInput, "blur");

    expect(await screen.findByText("As senhas não conferem.")).toBeOnTheScreen();
  });

  it("does not create the account while the passwords do not match", async () => {
    const postSpy = jest.spyOn(api, "POST");
    const { confirmationInput } = await fillValidForm();
    await fireEvent.changeText(confirmationInput, "different");

    await fireEvent.press(submitButton());

    expect(await screen.findByText("As senhas não conferem.")).toBeOnTheScreen();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it("says the e-mail already has an account and links to Entrar on a 409", async () => {
    answerWith(409, "urn:soldi:error:email-taken");
    await fillValidForm();

    await fireEvent.press(submitButton());

    expect(await screen.findByText("Este e-mail já tem conta.")).toBeOnTheScreen();
    expect(screen.queryByText("Server detail.")).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Entrar" }));
    expect(router.dismissTo).toHaveBeenCalledWith("/sign-in");
  });

  it("shows the throttle copy on a 429, never the server text", async () => {
    answerWith(429, "urn:soldi:error:rate-limited");
    await fillValidForm();

    await fireEvent.press(submitButton());

    expect(await screen.findByText("Muitas tentativas. Espere um pouco e tente de novo.")).toBeOnTheScreen();
    expect(screen.queryByText("Server detail.")).not.toBeOnTheScreen();
  });

  it("drops the 409 as soon as the e-mail changes", async () => {
    answerWith(409, "urn:soldi:error:email-taken");
    const { emailInput } = await fillValidForm();
    await fireEvent.press(submitButton());
    expect(await screen.findByText("Este e-mail já tem conta.")).toBeOnTheScreen();

    await fireEvent.changeText(emailInput, "bia@example.com");

    await waitFor(() => expect(screen.queryByText("Este e-mail já tem conta.")).not.toBeOnTheScreen());
  });

  it("shows the field errors instead of a stale server error on the next submit", async () => {
    answerWith(429, "urn:soldi:error:rate-limited");
    const { nameInput, passwordInput } = await fillValidForm();
    await fireEvent.press(submitButton());
    expect(await screen.findByText("Muitas tentativas. Espere um pouco e tente de novo.")).toBeOnTheScreen();

    await fireEvent.changeText(nameInput, "");
    await fireEvent.changeText(passwordInput, "short");
    await fireEvent.press(submitButton());

    expect(await screen.findByText("Informe seu nome")).toBeOnTheScreen();
    expect(screen.getByText("A senha precisa de pelo menos 8 caracteres")).toBeOnTheScreen();
    expect(screen.queryByText("Muitas tentativas. Espere um pouco e tente de novo.")).not.toBeOnTheScreen();
  });

  it("hides the e-mail-taken notice while the e-mail field has its own error", async () => {
    answerWith(409, "urn:soldi:error:email-taken");
    const { nameInput } = await fillValidForm();
    await fireEvent.press(submitButton());
    expect(await screen.findByText("Este e-mail já tem conta.")).toBeOnTheScreen();

    await fireEvent.changeText(nameInput, "");

    expect(await screen.findByText("Informe seu nome")).toBeOnTheScreen();
    expect(screen.queryByText("Este e-mail já tem conta.")).not.toBeOnTheScreen();
  });

  it("caps the name at 100 and the password at 128 characters, counting an emoji as one", async () => {
    const postSpy = jest.spyOn(api, "POST");
    const { nameInput, emailInput, passwordInput, confirmationInput } = await renderForm();
    expect(passwordInput).not.toHaveProp("maxLength");

    await fireEvent.changeText(nameInput, "a".repeat(101));
    await fireEvent.changeText(emailInput, "ana@example.com");
    await fireEvent.changeText(passwordInput, "a".repeat(129));
    await fireEvent.press(submitButton());

    expect(await screen.findByText("Use até 100 caracteres.")).toBeOnTheScreen();
    expect(screen.getByText("Use até 128 caracteres.")).toBeOnTheScreen();
    expect(postSpy).not.toHaveBeenCalled();

    postSpy.mockReturnValue(new Promise(() => undefined));
    await fireEvent.changeText(nameInput, "🙂".repeat(100));
    await fireEvent.changeText(passwordInput, "🙂".repeat(128));
    await fireEvent.changeText(confirmationInput, "🙂".repeat(128));
    await fireEvent.press(submitButton());

    expect(postSpy).toHaveBeenCalledWith("/api/auth/sign-up", {
      body: { name: "🙂".repeat(100), email: "ana@example.com", password: "🙂".repeat(128) },
    });
  });

  it("ignores a second tap while the account is being created", async () => {
    const postSpy = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    await fillValidForm();

    await fireEvent.press(submitButton());

    expect(await screen.findByRole("button", { name: "Criar conta", disabled: true })).toBeOnTheScreen();
    await fireEvent.press(submitButton());
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it("goes back to Entrar from Já tem conta", async () => {
    await renderForm();

    await fireEvent.press(screen.getByRole("link", { name: "Já tem conta? Entrar" }));

    expect(router.dismissTo).toHaveBeenCalledWith("/sign-in");
  });
});
