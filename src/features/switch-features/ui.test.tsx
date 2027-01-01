import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";

import { useAdmin } from "@/entities/session/model";
import { ApiError, api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { FeatureSwitches } from "./ui";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), dismissAll: jest.fn(), canDismiss: () => false } }));
jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(async () => "__Host-soldi_session=abc") }));

const OPTIONS = ["Desligado", "Só eu", "Todos"];

const never: Schemas["FeatureSwitch"] = { feature: "cards", state: "off", changed_at: null };
const saved: Schemas["FeatureSwitch"] = {
  feature: "cards",
  state: "only-me",
  changed_at: "2027-01-01T02:05:00.000Z",
};

const ok = <Body,>(data: Body) => ({ data, error: undefined, response: new Response() });
const failed = (status: number) => ({
  data: undefined,
  error: { detail: "Internal boom" },
  response: new Response(null, { status }),
});

/** `readSession` answers every read of the session after the first. */
const mockReads = (readSwitches: () => Promise<unknown>, readSession = async () => ok({ admin: true })) => {
  let sessionReads = 0;
  return jest.spyOn(api, "GET").mockImplementation(async (path) => {
    if (path === "/api/admin/features") return readSwitches();
    sessionReads += 1;
    return sessionReads === 1 ? ok({ admin: true }) : readSession();
  });
};

/** The screen's route keeps the session observed. */
const SwitchesForAdmin = () => (useAdmin() ? <FeatureSwitches /> : null);

const openSwitches = async () => {
  await render(<SwitchesForAdmin />, { wrapper: createWrapper() });
  await screen.findByRole("radio", { name: "Desligado" });
  return userEvent.setup();
};

const expectOnlyChecked = (checkedName: string) => {
  for (const name of OPTIONS) {
    const radio = screen.getByRole("radio", { name });
    if (name === checkedName) expect(radio).toBeChecked();
    else expect(radio).not.toBeChecked();
  }
};

const expectGroup = (state: "enabled" | "disabled") => {
  for (const radio of screen.getAllByRole("radio")) {
    if (state === "disabled") expect(radio).toBeDisabled();
    else expect(radio).toBeEnabled();
  }
};

describe("FeatureSwitches", () => {
  beforeEach(() => useToastStore.setState({ toast: null }));
  afterEach(() => jest.restoreAllMocks());

  it("shows a skeleton while the menus load", async () => {
    mockReads(() => new Promise(() => undefined));
    await render(<FeatureSwitches />, { wrapper: createWrapper() });

    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(3);
    expect(screen.queryByRole("radio")).not.toBeOnTheScreen();
  });

  it("says that the menus did not load and reads them again on the retry", async () => {
    let reply: unknown = failed(500);
    mockReads(async () => reply);
    await render(<FeatureSwitches />, { wrapper: createWrapper() });
    expect(await screen.findByText("Não foi possível carregar os menus.")).toBeOnTheScreen();

    reply = ok([never]);
    await userEvent.setup().press(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByRole("radio", { name: "Desligado" })).toBeOnTheScreen();
  });

  it("says when there is no internet", async () => {
    mockReads(() => Promise.reject(new TypeError("Network request failed")));
    await render(<FeatureSwitches />, { wrapper: createWrapper() });

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
  });

  it("lists the three states of each menu, whole rows as targets, with the current one picked", async () => {
    mockReads(async () => ok([never]));
    await openSwitches();

    expect(screen.getByRole("header", { name: "Cartões" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Cartões")).toHaveProp("accessibilityRole", "radiogroup");
    const radios = screen.getAllByRole("radio");
    expect(radios.map((radio) => radio.props.accessibilityLabel)).toEqual(OPTIONS);
    for (const radio of radios) expect(radio).toHaveProp("className", expect.stringContaining("min-h-14"));
    expectOnlyChecked("Desligado");
    expect(screen.getByText("Vale no próximo acesso de cada pessoa.")).toBeOnTheScreen();
    expect(screen.getByText("Nunca alterado")).toBeOnTheScreen();
  });

  it("dates the last change in São Paulo time", async () => {
    mockReads(async () => ok([saved]));
    await openSwitches();

    expectOnlyChecked("Só eu");
    expect(screen.getByText("Alterado em 31/12/2026 às 23:05")).toBeOnTheScreen();
  });

  it("saves the tapped state and stays disabled until the session is read again", async () => {
    let answerSave: (answer: unknown) => void = () => undefined;
    let answerSession: () => void = () => undefined;
    mockReads(
      async () => ok([never]),
      () => new Promise((resolve) => (answerSession = () => resolve(ok({ admin: true })))),
    );
    const put = jest.spyOn(api, "PUT").mockReturnValue(new Promise((resolve) => (answerSave = resolve)));
    const press = await openSwitches();

    await press.press(screen.getByRole("radio", { name: "Só eu" }));
    expect(put).toHaveBeenCalledWith("/api/admin/features/{feature}", {
      params: { path: { feature: "cards" } },
      body: { state: "only-me" },
    });
    expectOnlyChecked("Só eu");
    expectGroup("disabled");

    await act(async () => answerSave(ok(saved)));
    expect(await screen.findByText("Alterado em 31/12/2026 às 23:05")).toBeOnTheScreen();
    expectGroup("disabled");

    await act(async () => answerSession());
    await waitFor(() => expectGroup("enabled"));
    expectOnlyChecked("Só eu");
    expect(useToastStore.getState().toast).toBeNull();
  });

  it("keeps what was saved, without a toast, when the session cannot be read again", async () => {
    mockReads(
      async () => ok([never]),
      () => Promise.reject(new TypeError("Network request failed")),
    );
    jest.spyOn(api, "PUT").mockResolvedValue(ok(saved));
    const press = await openSwitches();

    await press.press(screen.getByRole("radio", { name: "Só eu" }));

    await waitFor(() => expectGroup("enabled"));
    expectOnlyChecked("Só eu");
    expect(useToastStore.getState().toast).toBeNull();
  });

  it.each([
    ["the server refuses", () => Promise.resolve(failed(500))],
    ["there is no internet", () => Promise.reject(new TypeError("Network request failed"))],
    ["the answer is an error", () => Promise.reject(new ApiError(429, "Too many"))],
  ])("goes back to the previous state and says so when %s", async (_case, answer) => {
    mockReads(async () => ok([never]));
    jest.spyOn(api, "PUT").mockImplementation(answer);
    const press = await openSwitches();

    await press.press(screen.getByRole("radio", { name: "Todos" }));

    await waitFor(() =>
      expect(useToastStore.getState().toast).toEqual({
        message: "Não foi possível salvar. Tente de novo.",
        tone: "error",
      }),
    );
    expectOnlyChecked("Desligado");
    expectGroup("enabled");
  });

  it("shows what the server holds when the answer to a save is lost", async () => {
    let stored = never;
    mockReads(async () => ok([stored]));
    jest.spyOn(api, "PUT").mockImplementation(async () => {
      stored = { ...saved, state: "everyone" };
      throw new TypeError("Network request failed");
    });
    const press = await openSwitches();

    await press.press(screen.getByRole("radio", { name: "Todos" }));

    await waitFor(() => expectOnlyChecked("Todos"));
    await waitFor(() => expectGroup("enabled"));
    expectOnlyChecked("Todos");
    expect(useToastStore.getState().toast).toMatchObject({ tone: "error" });
  });

  it("says that the save failed after the screen was left", async () => {
    let refuseSave: () => void = () => undefined;
    mockReads(async () => ok([never]));
    jest.spyOn(api, "PUT").mockReturnValue(new Promise((resolve) => (refuseSave = () => resolve(failed(500)))));
    const press = await openSwitches();

    await press.press(screen.getByRole("radio", { name: "Todos" }));
    await screen.unmount();
    await act(async () => refuseSave());

    await waitFor(() => expect(useToastStore.getState().toast).toMatchObject({ tone: "error" }));
  });

  it("saves nothing when the current state is tapped again", async () => {
    mockReads(async () => ok([never]));
    const put = jest.spyOn(api, "PUT");
    const press = await openSwitches();

    await press.press(screen.getByRole("radio", { name: "Desligado" }));

    expect(put).not.toHaveBeenCalled();
  });
});
