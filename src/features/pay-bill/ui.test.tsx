import { skipToken, useQuery } from "@tanstack/react-query";
import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { Alert } from "react-native";

import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import { BillPayPill, PayAmountSheet, PayBillById } from "./ui";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const internetRow: Schemas["BillOfMonth"] = {
  bill_id: "bill-1",
  name: "Internet",
  icon: "wifi",
  color: "cat-3",
  amount: "120.00",
  due_date: "2026-11-10",
  paid: false,
  overdue: false,
  lands_on: "2026-11-10",
  is_card: false,
  variable: false,
  adjusted: false,
  skipped: false,
};

const month: Schemas["MonthView"] = {
  month: "2026-11",
  balance_today: "0.00",
  balance_today_tier: "green",
  projected_balance: "0.00",
  projected_tier: "green",
  bills_of_month: [internetRow],
  days: [],
  savings: { saved: "0.00" },
  totals: { income: "0.00", performance: "0.00", saved: "0.00", spent: "0.00" },
};

const failure = {
  data: undefined,
  error: { detail: "Já paga", status: 409, title: "Conflict", type: "urn:soldi:error:already-paid" },
  response: new Response(null, { status: 409 }),
};

const payment: Schemas["Transaction"] = {
  id: "tx-1",
  amount: "120.00",
  date: "2026-11-10",
  kind: "bill",
  category: {
    id: "cat-1",
    name: "Internet",
    kind: "bill",
    color: "cat-3",
    icon: "wifi",
    is_card_group: false,
    is_savings: false,
  },
};

const paidReply = {
  data: payment,
  error: undefined,
  response: new Response(null, { status: 201 }),
};

/** Reads the row back from the month cache, like the list widget will; never refetches, so invalidation settles at once. */
const PillFromCache = () => {
  const view = useQuery<Schemas["MonthView"]>({
    queryKey: ["month", "2026-11"],
    queryFn: skipToken,
  });
  const row = view.data?.bills_of_month[0];
  return row ? <BillPayPill row={row} name="Internet" /> : null;
};

const renderPill = async (row: Partial<Schemas["BillOfMonth"]> = {}) => {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["month", "2026-11"], { ...month, bills_of_month: [{ ...internetRow, ...row }] });
  await render(<PillFromCache />, { wrapper: createWrapper(queryClient) });
  return { user: userEvent.setup() };
};

describe("BillPayPill", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("pays a fixed bill with today's date and flips to paid at once", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderPill();

    await user.press(screen.getByRole("button", { name: "Pagar Internet" }));

    expect(screen.getByLabelText("Pago, Internet: não paguei")).toHaveTextContent("✓ Pago");
    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
      body: { date: "2026-11-15", amount: undefined },
    });
  });

  it("pays a Vencido row carried from an earlier month on its due date", async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 5, 12) });
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderPill({ overdue: true });

    await user.press(screen.getByRole("button", { name: "Pagar Internet, vencida" }));

    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
      body: { date: "2026-11-10", amount: undefined },
    });
  });

  it("sends one request on a double tap", async () => {
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderPill();
    const pill = screen.getByRole("button", { name: "Pagar Internet" });

    await user.press(pill);
    await user.press(pill);

    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Pago, Internet: não paguei")).toBeDisabled();
  });

  it("labels an overdue bill and pays it", async () => {
    jest.spyOn(api, "POST").mockResolvedValue(paidReply);
    const { user } = await renderPill({ overdue: true });

    expect(screen.getByText("Vencido")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Pagar Internet, vencida" }));

    expect(await screen.findByText("✓ Pago")).toBeOnTheScreen();
  });

  it("unpays a paid row on tap, back to overdue past its due date", async () => {
    const remove = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const { user } = await renderPill({ paid: true });

    await user.press(screen.getByRole("button", { name: "Pago, Internet: não paguei" }));

    expect(await screen.findByRole("button", { name: "Pagar Internet, vencida" })).toBeOnTheScreen();
    expect(remove).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
    });
  });

  it("opens the amount sheet route for a variable bill instead of paying", async () => {
    const post = jest.spyOn(api, "POST");
    const { user } = await renderPill({ variable: true, overdue: true });

    await user.press(screen.getByRole("button", { name: "Pagar Internet, vencida" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: "bill-1", month: "2026-11" },
    });
    expect(post).not.toHaveBeenCalled();
  });

  it("draws a low, wide pill and keeps a 44 pt target through its hit slop", async () => {
    await renderPill({ paid: true });

    const pill = screen.getByRole("button", { name: "Pago, Internet: não paguei" });
    expect(pill).toHaveProp("className", expect.stringContaining("h-8"));
    expect(pill).toHaveProp("className", expect.stringContaining("px-4"));
    expect(pill).toHaveProp("hitSlop", 6);
  });

  it("labels a paid variable bill without the undo hint", async () => {
    await renderPill({ variable: true, paid: true });

    expect(screen.getByRole("button", { name: "Pago, Internet" })).toBeOnTheScreen();
  });

  it("rolls back and alerts a fixed text when paying fails", async () => {
    jest.spyOn(api, "POST").mockResolvedValue(failure);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { user } = await renderPill();

    await user.press(screen.getByRole("button", { name: "Pagar Internet" }));

    await waitFor(() => expect(alert).toHaveBeenCalledWith("Não foi possível atualizar o pagamento. Tente de novo."));
    expect(screen.getByRole("button", { name: "Pagar Internet" })).toBeOnTheScreen();
  });

  it("rolls back and alerts when unpaying fails", async () => {
    jest.spyOn(api, "DELETE").mockResolvedValue(failure);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { user } = await renderPill({ paid: true });

    await user.press(screen.getByRole("button", { name: "Pago, Internet: não paguei" }));

    await waitFor(() => expect(alert).toHaveBeenCalledWith("Não foi possível atualizar o pagamento. Tente de novo."));
    expect(screen.getByRole("button", { name: "Pago, Internet: não paguei" })).toBeOnTheScreen();
  });

  it("reads Pulada for a skipped month, with nothing to press", async () => {
    await renderPill({ skipped: true });

    expect(screen.getByText("Pulada")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

const variableRow: Schemas["BillOfMonth"] = { ...internetRow, name: "Luz", amount: "85.40", variable: true };

const renderSheet = async () => {
  const onClose = jest.fn();
  await render(<PayAmountSheet row={variableRow} onClose={onClose} />, { wrapper: createWrapper() });
  return { onClose, user: userEvent.setup() };
};

describe("PayAmountSheet", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("prefills the estimate and pays the typed amount as a Decimal string", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
    const post = jest.spyOn(api, "POST").mockResolvedValue(paidReply);
    const { user, onClose } = await renderSheet();

    expect(screen.getByText("Pagar Luz")).toBeOnTheScreen();
    expect(screen.getByLabelText("R$ 85,40")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Apagar" }));
    await user.press(screen.getByRole("button", { name: "Apagar" }));
    await user.press(screen.getByText("9"));
    await user.press(screen.getByText("1"));
    await user.press(screen.getByRole("button", { name: "Pagar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "bill-1" }, query: { month: "2026-11" } },
      body: { date: "2026-11-15", amount: "85.91" },
    });
  });

  it("asks for an amount above zero", async () => {
    const post = jest.spyOn(api, "POST");
    const { user } = await renderSheet();

    const erase = screen.getByRole("button", { name: "Apagar" });
    await user.press(erase);
    await user.press(erase);
    await user.press(erase);
    await user.press(erase);
    await user.press(screen.getByRole("button", { name: "Pagar" }));

    expect(screen.getByText("Informe um valor")).toBeOnTheScreen();
    expect(post).not.toHaveBeenCalled();
  });

  it("sends one request on a double tap", async () => {
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    const { user } = await renderSheet();
    const pay = screen.getByRole("button", { name: "Pagar" });

    await user.press(pay);
    await user.press(pay);

    expect(post).toHaveBeenCalledTimes(1);
  });

  it("keeps the sheet open with a fixed text when paying fails", async () => {
    jest.spyOn(api, "POST").mockResolvedValue(failure);
    const { user, onClose } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Pagar" }));

    expect(await screen.findByText("Não foi possível atualizar o pagamento. Tente de novo.")).toBeOnTheScreen();
    expect(screen.queryByText("Já paga")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says the bill is already paid this month when the server refuses so", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({
      ...failure,
      error: { ...failure.error, type: "urn:soldi:error:bill-already-paid" },
    });
    const { user } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Pagar" }));

    expect(await screen.findByText("Essa conta já foi paga neste mês.")).toBeOnTheScreen();
  });

  it("closes on Fechar", async () => {
    const { user, onClose } = await renderSheet();

    await user.press(screen.getByRole("button", { name: "Fechar" }));

    expect(onClose).toHaveBeenCalled();
  });
});

describe("PayBillById", () => {
  afterEach(() => jest.restoreAllMocks());

  const renderById = async (row: Partial<Schemas["BillOfMonth"]>) => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["month", "2026-11"], { ...month, bills_of_month: [{ ...internetRow, ...row }] });
    await render(<PayBillById billId="bill-1" month="2026-11" onClose={jest.fn()} />, {
      wrapper: createWrapper(queryClient),
    });
  };

  it("asks another amount for a fixed bill too", async () => {
    await renderById({});

    expect(screen.getByText("Pagar Internet")).toBeOnTheScreen();
    expect(screen.getByLabelText("R$ 120,00")).toBeOnTheScreen();
  });

  it("closes once paid, though the paid row has left the month's unpaid rows", async () => {
    let answer: (reply: typeof paidReply) => void = () => undefined;
    jest.spyOn(api, "POST").mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["month", "2026-11"], month);
    const onClose = jest.fn();
    await render(<PayBillById billId="bill-1" month="2026-11" onClose={onClose} />, {
      wrapper: createWrapper(queryClient),
    });

    await userEvent.setup().press(screen.getByRole("button", { name: "Pagar" }));
    await waitFor(() =>
      expect(queryClient.getQueryData<Schemas["MonthView"]>(["month", "2026-11"])?.bills_of_month[0].paid).toBe(true),
    );
    await act(async () => answer(paidReply));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.queryByText("Conta não encontrada")).not.toBeOnTheScreen();
  });

  it("asks nothing for a paid or skipped month", async () => {
    await renderById({ skipped: true });

    expect(screen.queryByText("Pagar Internet")).not.toBeOnTheScreen();
  });
});
