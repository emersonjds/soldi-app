import { act, render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";

import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import { AccountScreen } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => "__Host-soldi_session=abc"),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

const user: Schemas["User"] = {
  id: "7f1c2b8e-0000-4000-8000-000000000001",
  email: "ana@example.com",
  name: "Ana",
  email_verified: true,
  onboarded: true,
  tour_seen: true,
  admin: false,
  features: [],
};

const ok = (data: Schemas["User"]) => ({ data, error: undefined, response: new Response() });

const renderAccount = async () => {
  await render(<AccountScreen />, { wrapper: createWrapper() });
  await screen.findByText("ana@example.com");
  return userEvent.setup();
};

afterEach(() => jest.restoreAllMocks());

describe("AccountScreen", () => {
  it("shows the initial, the name, the e-mail and the account rows", async () => {
    jest.spyOn(api, "GET").mockResolvedValue(ok(user));
    await renderAccount();

    expect(screen.getByText("A", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Nome, Ana" })).toBeOnTheScreen();
    expect(screen.getByText("E-mail")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Senha" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Excluir conta" })).toBeOnTheScreen();
  });

  it("renames inline and shows the saved name", async () => {
    jest.spyOn(api, "GET").mockResolvedValue(ok(user));
    const patch = jest.spyOn(api, "PATCH").mockResolvedValue(ok({ ...user, name: "Ana Paula" }));
    const press = await renderAccount();

    await press.press(screen.getByRole("button", { name: "Nome, Ana" }));
    const field = screen.getByLabelText("Nome");
    await press.clear(field);
    await press.type(field, "  Ana Paula ");
    await press.press(screen.getByRole("button", { name: "Salvar" }));

    expect(patch).toHaveBeenCalledWith("/api/me", { body: { name: "Ana Paula" } });
    expect(await screen.findByRole("button", { name: "Nome, Ana Paula" })).toBeOnTheScreen();
  });

  it("asks for a name before saving an empty one", async () => {
    jest.spyOn(api, "GET").mockResolvedValue(ok(user));
    const patch = jest.spyOn(api, "PATCH");
    const press = await renderAccount();

    await press.press(screen.getByRole("button", { name: "Nome, Ana" }));
    await press.clear(screen.getByLabelText("Nome"));
    await press.press(screen.getByRole("button", { name: "Salvar" }));

    expect(screen.getByText("Informe seu nome")).toBeOnTheScreen();
    expect(patch).not.toHaveBeenCalled();
  });

  it("keeps the field and says so when the name cannot be saved", async () => {
    jest.spyOn(api, "GET").mockResolvedValue(ok(user));
    jest.spyOn(api, "PATCH").mockRejectedValue(new TypeError("Network request failed"));
    const press = await renderAccount();

    await press.press(screen.getByRole("button", { name: "Nome, Ana" }));
    await press.press(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Não foi possível salvar. Tente de novo.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Nome")).toBeOnTheScreen();
  });

  it.each([
    ["Senha", "/account/change-password"],
    ["Excluir conta", "/account/delete"],
  ])("opens %s", async (label, route) => {
    jest.spyOn(api, "GET").mockResolvedValue(ok(user));
    const press = await renderAccount();

    await press.press(screen.getByRole("button", { name: label }));

    expect(router.push).toHaveBeenCalledWith(route);
  });

  it("offers a retry when the account cannot be loaded", async () => {
    jest.spyOn(api, "GET").mockRejectedValue(new TypeError("Network request failed"));
    await render(<AccountScreen />, { wrapper: createWrapper() });

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
  });

  it("keeps a name being typed when a later read of the session fails", async () => {
    const get = jest.spyOn(api, "GET").mockResolvedValue(ok(user));
    const queryClient = createTestQueryClient();
    await render(<AccountScreen />, { wrapper: createWrapper(queryClient) });
    const press = userEvent.setup();
    await press.press(await screen.findByRole("button", { name: "Nome, Ana" }));
    await press.type(screen.getByLabelText("Nome"), " Paula");

    get.mockRejectedValue(new TypeError("Network request failed"));
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ["session"] });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(get).toHaveBeenCalledTimes(2);
    expect(screen.getByDisplayValue("Ana Paula")).toBeOnTheScreen();
  });

  it("shows a skeleton while the account loads", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    await render(<AccountScreen />, { wrapper: createWrapper() });

    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true }).length).toBeGreaterThan(0);
  });
});
