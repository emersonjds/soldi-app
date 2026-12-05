import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";

import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { ResetPasswordForm } from "./ui";

jest.mock("expo-router", () => ({ router: { dismissTo: jest.fn() } }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const accepted = () =>
  jest
    .spyOn(api, "POST")
    .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 202 }) });

const sendTo = async (email: string) => {
  await render(<ResetPasswordForm />, { wrapper: createWrapper() });
  const emailInput = screen.getByTestId("reset-password-email");
  await fireEvent.changeText(emailInput, email);
  await fireEvent.press(screen.getByRole("button", { name: "Enviar link" }));
  return emailInput;
};

describe("ResetPasswordForm", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("asks for a valid e-mail before calling the API", async () => {
    const postSpy = jest.spyOn(api, "POST");
    const emailInput = await sendTo("not-an-email");

    expect(await screen.findByText("E-mail inválido")).toBeOnTheScreen();
    expect(emailInput).toHaveProp("autoComplete", "email");
    expect(postSpy).not.toHaveBeenCalled();
  });

  it("sends from the keyboard's send key", async () => {
    const postSpy = accepted();
    await render(<ResetPasswordForm />, { wrapper: createWrapper() });
    const emailInput = screen.getByTestId("reset-password-email");
    await fireEvent.changeText(emailInput, "ana@example.com");

    await fireEvent(emailInput, "submitEditing");

    expect(await screen.findByText("Enviamos um link para ana@example.com")).toBeOnTheScreen();
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it("shows the sent state for any e-mail the server accepts, then goes back to Entrar", async () => {
    const postSpy = accepted();
    await sendTo("ana@example.com");

    expect(await screen.findByText("Enviamos um link para ana@example.com")).toBeOnTheScreen();
    expect(screen.getByText("Abra o e-mail no celular. Não chegou? Veja o spam.")).toBeOnTheScreen();
    expect(postSpy).toHaveBeenCalledWith("/api/auth/password-reset", { body: { email: "ana@example.com" } });
    await fireEvent.press(screen.getByRole("button", { name: "Voltar para entrar" }));
    expect(router.dismissTo).toHaveBeenCalledWith("/sign-in");
  });

  it("holds Enviar de novo for 30 s, then sends again to the same e-mail", async () => {
    jest.useFakeTimers();
    const postSpy = accepted();
    await sendTo("ana@example.com");

    expect(await screen.findByRole("button", { name: "Enviar de novo em 30 s", disabled: true })).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(29_000));
    expect(screen.getByText("Enviar de novo em 1 s")).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(1_000));
    await fireEvent.press(screen.getByRole("button", { name: "Enviar de novo" }));

    expect(await screen.findByText("Enviar de novo em 30 s")).toBeOnTheScreen();
    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(postSpy).toHaveBeenLastCalledWith("/api/auth/password-reset", { body: { email: "ana@example.com" } });
  });

  it.each([
    [429, "urn:soldi:error:rate-limited", "Muitas tentativas. Espere um pouco e tente de novo."],
    [500, undefined, "Não foi possível enviar o link. Tente de novo."],
  ])("stays on the form with fixed copy on a %i, never the server text", async (status, type, message) => {
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { type, detail: "Server detail." },
      response: new Response(null, { status }),
    });
    await sendTo("ana@example.com");

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.queryByText("Server detail.")).not.toBeOnTheScreen();
    expect(screen.queryByText("Enviamos um link para ana@example.com")).not.toBeOnTheScreen();
  });

  it("ignores a second tap while the link is being requested", async () => {
    const postSpy = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    await sendTo("ana@example.com");

    expect(await screen.findByRole("button", { name: "Enviar link", disabled: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Enviar link" }));
    expect(postSpy).toHaveBeenCalledTimes(1);
  });
});
