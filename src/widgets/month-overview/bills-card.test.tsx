import { act, render, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";

import { monthViewFixture } from "@/entities/month/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { setPending } from "@/shared/ui/undo-toast";

import { BillsCard } from "./bills-card";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const mockMonth = (reply: Schemas["MonthView"] | Error) =>
  jest.spyOn(api, "GET").mockImplementation(() => (reply instanceof Error ? Promise.reject(reply) : ok(reply)));

const renderCard = async (month = "2026-11") => {
  await render(<BillsCard month={month} />, { wrapper: createWrapper() });
  return userEvent.setup();
};

const internet = monthViewFixture.bills_of_month[3];
const nubank = monthViewFixture.bills_of_month[4];
const removed = { ...internet, skipped: true, lands_on: null };
const settled = { ...internet, paid: true, payment_date: "2026-12-04", transaction_id: "tx-internet" };

describe("BillsCard", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    setPending([internet.bill_id, settled.transaction_id], false);
    jest.mocked(router.push).mockClear();
  });

  it("hides a bill whose delete waits on the undo toast", async () => {
    setPending([internet.bill_id], true);
    mockMonth(monthViewFixture);
    await renderCard();

    expect(await screen.findByText("4 contas · 2 a pagar")).toBeOnTheScreen();
    expect(screen.queryByText(internet.name)).not.toBeOnTheScreen();
  });

  it("counts every bill of the month and lists them by due date", async () => {
    mockMonth(monthViewFixture);
    await renderCard();

    expect(await screen.findByText("Contas do mês")).toBeOnTheScreen();
    expect(screen.getByText("5 contas · 3 a pagar")).toBeOnTheScreen();
    expect(screen.getByText("Pago dia 5")).toBeOnTheScreen();
    const titles = screen
      .getAllByText(/^(Seguro Auto|Aluguel|Luz \(Enel\)|Internet Fibra|Nubank)$/)
      .map((node) => node.props.children);
    expect(titles).toEqual(["Seguro Auto", "Aluguel", "Luz (Enel)", "Internet Fibra", "Nubank"]);
  });

  it("filters to the unpaid bills on A pagar and to the paid ones on Pagas", async () => {
    mockMonth(monthViewFixture);
    const user = await renderCard();

    await user.press(await screen.findByRole("button", { name: "A pagar" }));
    expect(screen.queryByText("Aluguel")).not.toBeOnTheScreen();
    expect(screen.getByText("Internet Fibra")).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Pagas" }));
    expect(screen.getByText("Aluguel")).toBeOnTheScreen();
    expect(screen.queryByText("Internet Fibra")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Todas" }));
    expect(screen.getByText("Internet Fibra")).toBeOnTheScreen();
  });

  it("reads a settled conta by its day, with a static ✓ Pago and its amount opening the payment", async () => {
    mockMonth(monthViewFixture);
    const user = await renderCard();

    expect(await screen.findByText("Pago dia 2")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /(Pago|Pagar) Seguro Auto|Pago, Seguro Auto/ })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: /^R\$\s380,00: ajustar valor pago de Seguro Auto$/ }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-seguro", month: "2026-11" },
    });
  });

  it("shows nothing late for an unpaid row past its day", async () => {
    const past = { ...internet, due_date: "2020-11-02", overdue: true };
    mockMonth({ ...monthViewFixture, bills_of_month: [past, { ...past, bill_id: "bill-visa", is_card: true }] });
    await renderCard("2020-11");

    expect(await screen.findAllByText("Dia 2 · entra sozinha")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Pagar Internet Fibra" })).toBeOnTheScreen();
    expect(screen.queryByText(/atrasad|venc(eu|ido|ida)|não paguei/i)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/vencid|não paguei/i)).not.toBeOnTheScreen();
  });

  it("shows the fatura amount with no pay pill, and opens the fatura of its due month", async () => {
    mockMonth(monthViewFixture);
    const user = await renderCard();

    expect(await screen.findByText("Dia 23 · entra sozinha")).toBeOnTheScreen();
    expect(screen.getByText("R$ 1.562,94")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Pagar Nubank/ })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Ver fatura Nubank" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/cards/[id]",
      params: { id: "bill-nubank", month: "2026-11" },
    });
  });

  it("marks a fatura with its bank's color in place of the category circle, and no other conta", async () => {
    mockMonth(monthViewFixture);
    await renderCard();
    const hidden = { includeHiddenElements: true };

    const fatura = within(await screen.findByRole("button", { name: "Ver fatura Nubank" }));
    expect(fatura.getByText("N", hidden)).toBeOnTheScreen();
    expect(fatura.queryByTestId("category-glyph", hidden)).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("bank-mark-card", hidden)).toHaveLength(1);
    expect(screen.getAllByTestId("category-glyph", hidden)).toHaveLength(4);
  });

  it("opens the month sheet when an unpaid conta is tapped", async () => {
    mockMonth(monthViewFixture);
    const user = await renderCard();

    await user.press(await screen.findByRole("button", { name: "Abrir Internet Fibra" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: internet.bill_id, month: "2026-11" },
    });
  });

  it("opens the entry of a paid conta in the month it was paid", async () => {
    mockMonth({ ...monthViewFixture, bills_of_month: [settled] });
    const user = await renderCard();

    await user.press(await screen.findByRole("button", { name: "Abrir Internet Fibra" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-internet", month: "2026-12" },
    });
  });

  it.each([{ transaction_id: null }, { payment_date: null }])("opens nothing for a paid conta with %p", async (gap) => {
    mockMonth({ ...monthViewFixture, bills_of_month: [{ ...settled, ...gap }] });
    const user = await renderCard();

    const row = await screen.findByRole("button", { name: "Abrir Internet Fibra" });
    expect(row).toBeDisabled();
    await user.press(row);

    expect(router.push).not.toHaveBeenCalled();
  });

  it("still opens the fatura of a paid card", async () => {
    mockMonth({ ...monthViewFixture, bills_of_month: [{ ...nubank, paid: true, transaction_id: null }] });
    const user = await renderCard();

    await user.press(await screen.findByRole("button", { name: "Ver fatura Nubank" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/cards/[id]",
      params: { id: "bill-nubank", month: "2026-11" },
    });
  });

  it.each(["2026-11-02", "2099-11-23"])("shows a static ✓ Pago on a paid fatura due %s", async (dueDate) => {
    const fatura = { ...nubank, due_date: dueDate, paid: true, payment_date: "2020-01-02", transaction_id: "tx-visa" };
    mockMonth({ ...monthViewFixture, bills_of_month: [fatura] });
    await renderCard();

    expect(await screen.findByText("✓ Pago")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /desfazer|^Pago/i })).not.toBeOnTheScreen();
  });

  it("hides a paid conta while its entry's delete waits, and shows it again on Desfazer", async () => {
    mockMonth({ ...monthViewFixture, bills_of_month: [settled, nubank] });
    await renderCard();
    expect(await screen.findByText("2 contas · 1 a pagar")).toBeOnTheScreen();

    await act(() => setPending([settled.transaction_id], true));
    expect(screen.queryByText(internet.name)).not.toBeOnTheScreen();
    expect(screen.getByText("1 contas · 1 a pagar")).toBeOnTheScreen();

    await act(() => setPending([settled.transaction_id], false));
    expect(screen.getByText(internet.name)).toBeOnTheScreen();
  });

  it("keeps a removed conta out of every filter and count", async () => {
    mockMonth({ ...monthViewFixture, bills_of_month: [removed, nubank] });
    const user = await renderCard();

    expect(await screen.findByText("1 contas · 1 a pagar")).toBeOnTheScreen();
    for (const filter of ["Todas", "A pagar", "Pagas"]) {
      await user.press(screen.getByRole("button", { name: filter }));
      expect(screen.queryByText(internet.name)).not.toBeOnTheScreen();
    }
  });

  it("lists a removed conta under the closed line, struck, with no pill, and opens its month sheet", async () => {
    mockMonth({ ...monthViewFixture, bills_of_month: [removed, nubank] });
    const user = await renderCard();

    const line = await screen.findByRole("button", { name: "Fora do saldo de novembro (1)" });
    expect(line).toBeCollapsed();
    await user.press(line);

    expect(line).toBeExpanded();
    expect(screen.getByText(internet.name)).toBeOnTheScreen();
    expect(screen.getByText("Fora do saldo de novembro")).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s149,90$/)).toHaveProp("className", expect.stringContaining("line-through"));
    expect(screen.queryByText(/^(Pagar|✓ Pago)$/)).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Abrir Internet Fibra" }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: internet.bill_id, month: "2026-11" },
    });

    await user.press(line);
    expect(screen.queryByText(internet.name)).not.toBeOnTheScreen();
  });

  it("shows only the closed line, with no empty message, when every conta was removed", async () => {
    mockMonth({ ...monthViewFixture, bills_of_month: [removed] });
    const user = await renderCard();

    expect(await screen.findByRole("button", { name: "Fora do saldo de novembro (1)" })).toBeOnTheScreen();
    expect(screen.getByText("Nada a pagar neste mês")).toBeOnTheScreen();
    expect(screen.queryByText(/^0 contas/)).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Pagas" }));
    expect(screen.queryByText(/^Nenhuma conta/)).not.toBeOnTheScreen();
    expect(screen.queryByText(internet.name)).not.toBeOnTheScreen();
  });

  it("leaves a conta removed from another month out of this month's closed line", async () => {
    const carried = { ...removed, due_date: "2026-10-15" };
    mockMonth({ ...monthViewFixture, bills_of_month: [carried, nubank] });
    await renderCard();

    expect(await screen.findByText("1 contas · 1 a pagar")).toBeOnTheScreen();
    expect(screen.queryByText(/^Fora do saldo/)).not.toBeOnTheScreen();
  });

  it("shows no closed line when nothing was removed", async () => {
    mockMonth(monthViewFixture);
    await renderCard();

    expect(await screen.findByText("5 contas · 3 a pagar")).toBeOnTheScreen();
    expect(screen.queryByText(/^Fora do saldo/)).not.toBeOnTheScreen();
  });

  it("marks an unpaid variable bill as an estimate and asks its amount before paying", async () => {
    mockMonth(monthViewFixture);
    const user = await renderCard();

    expect(await screen.findByText("≈")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Pagar Luz (Enel)" }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: expect.any(String), month: "2026-11" },
    });
  });

  it("says so when no bill is left to pay on A pagar", async () => {
    mockMonth({ ...monthViewFixture, bills_of_month: [{ ...internet, paid: true }] });
    const user = await renderCard();

    await user.press(await screen.findByRole("button", { name: "A pagar" }));

    expect(screen.getByText("Nenhuma conta a pagar.")).toBeOnTheScreen();
    expect(screen.queryByText(internet.name)).not.toBeOnTheScreen();
  });

  it("says so when no bill is paid yet on Pagas", async () => {
    mockMonth({ ...monthViewFixture, bills_of_month: [{ ...internet, paid: false }] });
    const user = await renderCard();

    await user.press(await screen.findByRole("button", { name: "Pagas" }));

    expect(screen.getByText("Nenhuma conta paga ainda.")).toBeOnTheScreen();
    expect(screen.queryByText(internet.name)).not.toBeOnTheScreen();
  });

  it("counts a payment dated ahead as still to pay, captioned with its date", async () => {
    const scheduled = { ...internet, due_date: "2099-01-10", paid: true, payment_date: "2099-01-04", lands_on: null };
    mockMonth({ ...monthViewFixture, bills_of_month: [scheduled] });
    const user = await renderCard("2099-01");

    expect(await screen.findByText("1 contas · 1 a pagar")).toBeOnTheScreen();
    expect(screen.getByText("Marcada para 04/01")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "A pagar" }));
    expect(screen.getByText(internet.name)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Pagas" }));
    expect(screen.queryByText(internet.name)).not.toBeOnTheScreen();
  });

  it("tells an earlier month's row from this month's, and opens the pressed one's payment", async () => {
    const earlier = { ...settled, due_date: "2099-10-15", payment_date: "2099-11-20", lands_on: null };
    const ownRow = { ...internet, due_date: "2099-11-15" };
    const fatura = { ...earlier, bill_id: "bill-visa", name: "Visa", is_card: true };
    mockMonth({ ...monthViewFixture, bills_of_month: [ownRow, earlier, fatura] });
    const user = await renderCard("2099-11");

    expect(await screen.findByText("Conta de outubro · Marcada para 20/11")).toBeOnTheScreen();
    expect(screen.getByText("Fatura de outubro · Marcada para 20/11")).toBeOnTheScreen();
    expect(screen.getByText("Dia 15 · entra sozinha")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: `Abrir ${internet.name}` })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Ver fatura Visa de outubro" })).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: `Desfazer pagamento marcado para 20/11, ${internet.name} de outubro` }),
    ).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: `Abrir ${internet.name} de outubro` }));

    expect(router.push).toHaveBeenLastCalledWith({
      pathname: "/transaction/[id]",
      params: { id: "tx-internet", month: "2099-11" },
    });
  });

  it("says the day of a payment made outside the bill's month", async () => {
    const paidOn = (id: string, due_date: string, payment_date: string) => ({
      ...internet,
      bill_id: id,
      due_date,
      paid: true,
      payment_date,
    });
    mockMonth({
      ...monthViewFixture,
      bills_of_month: [
        paidOn("late", "2025-12-15", "2026-01-04"),
        paidOn("early", "2026-01-10", "2025-12-30"),
        paidOn("on-month", "2026-01-15", "2026-01-12"),
      ],
    });
    await renderCard("2026-01");

    expect(await screen.findByText("3 contas · 0 a pagar")).toBeOnTheScreen();
    expect(screen.getByText("Paga em 04/01")).toBeOnTheScreen();
    expect(screen.getByText("Paga em 30/12/2025")).toBeOnTheScreen();
    expect(screen.getByText("Pago dia 12")).toBeOnTheScreen();
  });

  it("shows at most 5 rows", async () => {
    const extra = (name: string, day: string) => ({ ...internet, bill_id: `bill-${name}`, name, due_date: day });
    mockMonth({
      ...monthViewFixture,
      bills_of_month: [...monthViewFixture.bills_of_month, extra("Academia", "2026-11-28"), extra("Gás", "2026-11-29")],
    });
    await renderCard();

    expect(await screen.findByText("7 contas · 5 a pagar")).toBeOnTheScreen();
    expect(screen.getByText("Nubank")).toBeOnTheScreen();
    expect(screen.queryByText("Academia")).not.toBeOnTheScreen();
    expect(screen.queryByText("Gás")).not.toBeOnTheScreen();
  });

  const renderWithFeatures = async (features: Schemas["Feature"][], rows = monthViewFixture.bills_of_month) => {
    mockMonth({ ...monthViewFixture, bills_of_month: rows });
    const queryClient = createTestQueryClient();
    queryClient.setQueryDefaults(["session"], { staleTime: Infinity });
    queryClient.setQueryData(["session"], { features });
    await render(<BillsCard month="2026-11" />, { wrapper: createWrapper(queryClient) });
    await screen.findByRole("link", { name: "Ver todas" });
    return userEvent.setup();
  };

  it("opens Cartões on Ver cartões with the cards feature", async () => {
    const user = await renderWithFeatures(["cards"]);

    await user.press(screen.getByRole("link", { name: "Ver cartões" }));

    expect(router.push).toHaveBeenCalledWith("/cards");
  });

  it("has no Ver cartões without the feature, nor in a month with no fatura", async () => {
    await renderWithFeatures([]);
    expect(screen.queryByText("Ver cartões")).not.toBeOnTheScreen();
    await screen.unmount();

    await renderWithFeatures(["cards"], [internet]);
    expect(screen.queryByText("Ver cartões")).not.toBeOnTheScreen();
  });

  it("opens the bills screen on Ver todas", async () => {
    mockMonth(monthViewFixture);
    const user = await renderCard();

    await user.press(await screen.findByRole("link", { name: "Ver todas" }));
    expect(router.push).toHaveBeenCalledWith("/bills");
  });

  it("shows a card-height skeleton while loading", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    await renderCard();
    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(1);
  });

  it("renders nothing for a month without bills", async () => {
    mockMonth({ ...monthViewFixture, bills_of_month: [] });
    await renderCard();
    await waitFor(() => expect(screen.toJSON()).toBeNull());
  });

  it("leaves a month error to the hero card", async () => {
    mockMonth(new TypeError("Network request failed"));
    await renderCard();
    await waitFor(() => expect(screen.toJSON()).toBeNull());
  });
});
