import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import { cofrinhosMockFixture } from "@/entities/cofrinho/fixtures";
import { useSaveToCofrinho, useWithdrawFromCofrinho } from "@/entities/cofrinho/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { savingsEntriesFixture } from "@/entities/transaction/fixtures";
import { useDeleteTransaction, useUpdateTransaction } from "@/entities/transaction/model";
import { ApiError, api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { setPending } from "@/shared/ui/undo-toast";

import { CofrinhoMovements } from "./ui";

jest.mock("expo-router", () => ({
  router: { back: jest.fn() },
  // The header's title, rendered inline so a test can read it.
  Stack: {
    Screen: ({ options }: { options: { title: string } }) => {
      const { createElement } = jest.requireActual<typeof import("react")>("react");
      const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
      return createElement(Text, null, options.title);
    },
  },
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const MOVEMENTS = "/api/cofrinhos/{category_id}/movements";
const viagem = cofrinhosMockFixture.items[1];
const { deposit, withdrawal } = savingsEntriesFixture;

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

type Replies = { movements?: Schemas["Transaction"][] | Error | null; cofrinhos?: Schemas["Cofrinhos"] };

const mockApi = ({ movements = [], cofrinhos = cofrinhosMockFixture }: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/cofrinhos") return ok(cofrinhos);
    if (movements === null) return new Promise(() => undefined);
    return movements instanceof Error ? Promise.reject(movements) : ok(movements);
  });

const renderMovements = (cofrinhoId = viagem.category_id) =>
  render(<CofrinhoMovements cofrinhoId={cofrinhoId} />, { wrapper: createWrapper() });

describe("CofrinhoMovements", () => {
  beforeEach(() => act(() => useSelectedMonth.setState({ month: "2026-11" })));
  afterEach(() => jest.restoreAllMocks());

  it("reads money put away as Guardado and money taken back as Tirado, under the cofrinho's name", async () => {
    const getSpy = mockApi({ movements: [{ ...withdrawal, note: "Passagem" }, deposit] });
    await renderMovements();

    expect(await screen.findByText("Guardado")).toBeOnTheScreen();
    expect(screen.getByText("Viagem")).toBeOnTheScreen();
    expect(screen.getByText("09/11")).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s100,00$/)).toBeOnTheScreen();
    expect(screen.getByText("Tirado")).toBeOnTheScreen();
    expect(screen.getByText("09/11 · Passagem")).toBeOnTheScreen();
    expect(screen.getByText(/^\+R\$\s60,00$/)).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(getSpy).toHaveBeenCalledWith(MOVEMENTS, {
      params: { path: { category_id: viagem.category_id }, query: { limit: 200 } },
    });
  });

  it("reads a future entry as Previsto, whatever its sign", async () => {
    mockApi({
      movements: [
        { ...deposit, date: "2027-12-05" },
        { ...withdrawal, date: "2026-11-11" },
      ],
    });
    await renderMovements();

    expect(await screen.findAllByText("Previsto")).toHaveLength(2);
    expect(screen.getByText("05/12/2027")).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s60,00$/)).toBeOnTheScreen();
    expect(screen.queryByText(/^(Guardado|Tirado)$/)).not.toBeOnTheScreen();
  });

  it("says when nothing was put away yet", async () => {
    mockApi();
    await renderMovements();

    expect(await screen.findByText("Nada guardado aqui ainda")).toBeOnTheScreen();
  });

  it("holds the place of three rows while the history loads", async () => {
    mockApi({ movements: null });
    await renderMovements();

    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(3);
  });

  it("shows the failure and loads again on retry", async () => {
    mockApi({ movements: new TypeError("Network request failed") });
    await renderMovements();
    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();

    mockApi({ movements: [deposit] });
    await userEvent.setup().press(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByText("Guardado")).toBeOnTheScreen();
  });

  it.each([
    [404, undefined],
    [422, "urn:soldi:error:not-a-cofrinho"],
  ])("says the cofrinho is gone on a %s for its id, and goes back", async (status, problemType) => {
    mockApi({ movements: new ApiError(status, "x", [], problemType) });
    await renderMovements("cof-unknown");

    expect(await screen.findByText("Cofrinho não encontrado")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Voltar" }));
    expect(router.back).toHaveBeenCalled();
  });

  it("stays Movimentos for Economia itself, whose history holds every cofrinho's entries", async () => {
    const livre = { ...viagem, category_id: "economia", name: "Sem objetivo", parent: true };
    mockApi({ movements: [deposit], cofrinhos: { ...cofrinhosMockFixture, items: [livre] } });
    await renderMovements("economia");

    expect(await screen.findByText("Guardado")).toBeOnTheScreen();
    expect(screen.getByText("Movimentos")).toBeOnTheScreen();
    expect(screen.queryByText("Sem objetivo")).not.toBeOnTheScreen();
  });

  it("leaves out an entry whose delete waits on its undo toast", async () => {
    mockApi({ movements: [withdrawal, deposit] });
    await renderMovements();
    await screen.findByText("Tirado");

    await act(async () => setPending([withdrawal.id], true));
    expect(screen.queryByText("Tirado")).not.toBeOnTheScreen();
    expect(screen.getByText("Guardado")).toBeOnTheScreen();

    await act(async () => setPending([withdrawal.id], false));
    expect(screen.getByText("Tirado")).toBeOnTheScreen();
  });
});

type Actions = {
  save: ReturnType<typeof useSaveToCofrinho>;
  withdraw: ReturnType<typeof useWithdrawFromCofrinho>;
  update: ReturnType<typeof useUpdateTransaction>;
  remove: ReturnType<typeof useDeleteTransaction>;
};

describe("CofrinhoMovements after a change elsewhere", () => {
  afterEach(() => jest.restoreAllMocks());

  const move = { categoryId: viagem.category_id, amount: "50.00", date: "2026-11-10" };

  const renderWithActions = async () => {
    const queryClient = createTestQueryClient();
    const actions: { current?: Actions } = {};
    const Screen = () => {
      actions.current = {
        save: useSaveToCofrinho(),
        withdraw: useWithdrawFromCofrinho(),
        update: useUpdateTransaction(),
        remove: useDeleteTransaction(() => undefined),
      };
      return <CofrinhoMovements cofrinhoId={viagem.category_id} />;
    };
    await render(<Screen />, { wrapper: createWrapper(queryClient) });
    await screen.findByText("Nada guardado aqui ainda");
    await screen.findByText("Viagem");
    return { queryClient, actions };
  };

  it.each<[string, (actions: Actions) => Promise<unknown>]>([
    ["Guardar", ({ save }) => save.mutateAsync(move)],
    ["Resgatar", ({ withdraw }) => withdraw.mutateAsync(move)],
    ["an edit", ({ update }) => update.mutateAsync({ id: deposit.id, scope: "this", amount: "90.00" })],
    ["a delete", ({ remove }) => remove.mutateAsync({ id: withdrawal.id, scope: "this", hidden: [] })],
  ])("refetches after %s", async (_change, run) => {
    mockApi();
    for (const method of ["POST", "PATCH", "DELETE"] as const)
      jest.spyOn(api, method).mockImplementation(() => ok({ id: "tx-new" }));
    const { actions } = await renderWithActions();

    mockApi({ movements: [deposit] });
    await act(async () => {
      if (actions.current) await run(actions.current);
    });

    expect(await screen.findByText("Guardado")).toBeOnTheScreen();
  });

  it("still moves the card and the total at once, and rolls both back when Guardar fails", async () => {
    mockApi();
    let fail: (error: Error) => void = () => undefined;
    jest.spyOn(api, "POST").mockReturnValue(new Promise((_resolve, reject) => (fail = reject)));
    const { queryClient, actions } = await renderWithActions();
    const cached = () => queryClient.getQueryData<Schemas["Cofrinhos"]>(["cofrinhos", "2026-11"]);

    await act(async () => actions.current?.save.mutate(move));
    await waitFor(() => expect(cached()?.total_saved).toBe("5500.00"));
    expect(cached()?.items[1].balance).toBe("1500.00");

    await act(async () => fail(new TypeError("Network request failed")));
    await waitFor(() => expect(actions.current?.save.isError).toBe(true));
    expect(cached()).toEqual(cofrinhosMockFixture);
  });
});
