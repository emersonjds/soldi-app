import { render, screen, userEvent, within } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { PayWith } from "./ui";

const card = (name: string, extra: Partial<Schemas["Bill"]> = {}): Schemas["Bill"] => ({
  id: `card-${name}`,
  category_id: "id-Cartões",
  name,
  due_day: 10,
  closing_day: 3,
  active: true,
  variable: true,
  ...extra,
});

const rent: Schemas["Bill"] = { ...card("Aluguel"), id: "bill-rent", closing_day: null };

const mockBills = (bills: Schemas["Bill"][]) =>
  jest
    .spyOn(api, "GET")
    .mockImplementation(() => Promise.resolve({ data: bills, error: undefined, response: new Response() }));

const LINK = "Pagou no cartão? Cadastrar cartão";
const HINT = "Sai do saldo só no dia da fatura.";

const renderPayWith = async (bills: Schemas["Bill"][], value = "", onNewCard?: () => void) => {
  mockBills(bills);
  const onChange = jest.fn();
  const view = await render(<PayWith value={value} onChange={onChange} onNewCard={onNewCard} />, {
    wrapper: createWrapper(),
  });
  return { onChange, view, user: userEvent.setup() };
};

describe("PayWith", () => {
  afterEach(() => jest.restoreAllMocks());

  it("offers Saldo and each active card, and hands back the picked card", async () => {
    const { onChange, user } = await renderPayWith([rent, card("Roxinho"), card("Velho", { active: false })]);

    expect(await screen.findByText("Pagar com")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Saldo" })).toBeChecked();
    expect(screen.queryByText("Aluguel")).not.toBeOnTheScreen();
    expect(screen.queryByText("Velho")).not.toBeOnTheScreen();
    expect(screen.queryByText(HINT)).not.toBeOnTheScreen();

    await user.press(screen.getByText("Roxinho"));
    expect(onChange).toHaveBeenCalledWith("card-Roxinho");
  });

  it("hands back an empty id for Saldo", async () => {
    const { onChange, user } = await renderPayWith([card("Roxinho")], "card-Roxinho");

    await screen.findByText("Pagar com");
    expect(screen.getByRole("radio", { name: "Roxinho" })).toBeChecked();
    expect(screen.getByText(HINT)).toBeOnTheScreen();
    await user.press(screen.getByText("Saldo"));

    expect(onChange).toHaveBeenCalledWith("");
  });

  it.each([
    { choices: "segments", names: ["Porto", "Nubank"], role: "radio" },
    { choices: "chips", names: ["Porto", "Nubank", "Inter"], role: "button" },
  ])("marks each card with its bank's color and Saldo with none, in $choices", async ({ names, role }) => {
    await renderPayWith(names.map((name) => card(name)));
    await screen.findByText("Pagar com");
    const hidden = { includeHiddenElements: true };

    for (const name of names)
      expect(within(screen.getByRole(role, { name })).getByTestId("bank-mark-card", hidden)).toBeOnTheScreen();
    expect(
      within(screen.getByRole(role, { name: "Saldo" })).queryByTestId("bank-mark-card", hidden),
    ).not.toBeOnTheScreen();
  });

  it("wraps four or more choices in chips", async () => {
    const names = ["Roxinho", "Azul", "Ouro"];
    const { onChange, user } = await renderPayWith(
      names.map((name) => card(name)),
      "card-Azul",
    );

    await screen.findByText("Pagar com");
    expect(screen.getByRole("button", { name: "Azul" })).toBeSelected();
    await user.press(screen.getByText("Ouro"));
    expect(onChange).toHaveBeenCalledWith("card-Ouro");
  });

  it("offers to register a card when there is none", async () => {
    const onNewCard = jest.fn();
    const { user } = await renderPayWith([rent, card("Velho", { active: false })], "", onNewCard);

    await user.press(await screen.findByRole("link", { name: LINK }));

    expect(onNewCard).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Pagar com")).not.toBeOnTheScreen();
  });

  it("offers no new card while a card exists", async () => {
    await renderPayWith([card("Roxinho")], "", jest.fn());

    await screen.findByText("Pagar com");
    expect(screen.queryByRole("link", { name: LINK })).not.toBeOnTheScreen();
  });

  it("renders nothing without a card or a way to add one", async () => {
    const { view } = await renderPayWith([rent]);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(view.toJSON()).toBeNull();
  });
});
