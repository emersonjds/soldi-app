import { act, fireEvent, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";

import type { BillOfMonth } from "@/entities/bill/model";
import { useMonth } from "@/entities/month/model";
import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { TOAST_MS, ToastHost, useToastStore } from "@/shared/ui/undo-toast";

import { PayFaturaButton } from "./ui";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

const row: BillOfMonth = {
  bill_id: "card-1",
  name: "Nubank",
  icon: "credit-card",
  color: "cat-7",
  amount: "1562.94",
  due_date: "2026-11-15",
  paid: false,
  overdue: false,
  lands_on: "2026-11-15",
  is_card: true,
  variable: false,
  adjusted: false,
  skipped: false,
};

const monthOf = (rows: BillOfMonth[]): Schemas["MonthView"] => ({
  month: "2026-11",
  balance_today: "0.00",
  balance_today_tier: "green",
  projected_balance: "0.00",
  projected_tier: "green",
  bills_of_month: rows,
  days: [],
  savings: { saved: "0.00" },
  totals: { income: "0.00", performance: "0.00", saved: "0.00", spent: "0.00" },
});

const payment: Schemas["Transaction"] = {
  id: "tx-pay",
  date: "2026-11-12",
  amount: "1562.94",
  kind: "bill",
  category: {
    id: "cards",
    name: "Cartões",
    kind: "bill",
    color: "cat-7",
    icon: "credit-card",
    is_card_group: true,
    is_savings: false,
  },
};

const refusal = {
  data: undefined,
  error: { detail: "x", status: 409, title: "Conflict", type: "urn:soldi:error:bill-already-paid" },
  response: new Response(null, { status: 409 }),
};

/** The button reads its row from the month query, as the fatura screen does. */
const Harness = ({ total }: { total: string }) => {
  const month = useMonth("2026-11");
  const current = month.data?.bills_of_month[0];
  return current ? <PayFaturaButton row={current} total={total} /> : null;
};

const renderButton = async (rows: BillOfMonth[] = [row], total = "1562.94") => {
  jest
    .spyOn(api, "GET")
    .mockImplementation(() => Promise.resolve({ data: monthOf(rows), error: undefined, response: new Response() }));
  const queryClient = createTestQueryClient();
  await render(
    <>
      <Harness total={total} />
      <ToastHost />
    </>,
    { wrapper: createWrapper(queryClient) },
  );
  return userEvent.setup();
};

describe("PayFaturaButton", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 12, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    useToastStore.setState({ toast: null });
  });

  it("pays the fatura's total today in one tap, flips to paid and offers Desfazer", async () => {
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: payment, error: undefined, response: new Response() });
    const user = await renderButton();
    const button = await screen.findByRole("button", { name: "Pagar fatura" });
    jest
      .mocked(api.GET)
      .mockImplementation(() =>
        Promise.resolve({ data: monthOf([{ ...row, paid: true }]), error: undefined, response: new Response() }),
      );

    await user.press(button);

    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "card-1" }, query: { month: "2026-11" } },
      body: { date: "2026-11-12", amount: "1562.94" },
    });
    expect(screen.getByRole("button", { name: "Pagar fatura" })).toBeDisabled();
    expect(screen.getByText("Fatura paga")).toBeOnTheScreen();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith("success");
  });

  it("dates a fatura of another month on its due date", async () => {
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: payment, error: undefined, response: new Response() });
    jest.setSystemTime(new Date(2026, 11, 5, 12));
    const user = await renderButton([{ ...row, overdue: true }]);

    await user.press(await screen.findByRole("button", { name: "Pagar fatura" }));

    expect(post).toHaveBeenCalledWith("/api/bills/{id}/pay", {
      params: { path: { id: "card-1" }, query: { month: "2026-11" } },
      body: { date: "2026-11-15", amount: "1562.94" },
    });
  });

  it("sends one request on a double tap", async () => {
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise(() => undefined));
    await renderButton();
    const button = await screen.findByRole("button", { name: "Pagar fatura" });

    // Both presses land before React re-renders the disabled button.
    await act(async () => {
      void fireEvent.press(button);
      void fireEvent.press(button);
    });

    expect(post).toHaveBeenCalledTimes(1);
  });

  it("undoes the payment once it has landed", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({ data: payment, error: undefined, response: new Response() });
    const remove = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const user = await renderButton();

    await user.press(await screen.findByRole("button", { name: "Pagar fatura" }));
    await user.press(screen.getByRole("button", { name: "Desfazer" }));

    await waitFor(() =>
      expect(remove).toHaveBeenCalledWith("/api/bills/{id}/pay", {
        params: { path: { id: "card-1" }, query: { month: "2026-11" } },
      }),
    );
  });

  it("puts the fatura back and says why when the payment fails, and Desfazer then does nothing", async () => {
    jest.spyOn(api, "POST").mockResolvedValue(refusal);
    const remove = jest.spyOn(api, "DELETE");
    const user = await renderButton();

    await user.press(await screen.findByRole("button", { name: "Pagar fatura" }));

    expect(await screen.findByText("A fatura de novembro já está paga.")).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(TOAST_MS));
    expect(remove).not.toHaveBeenCalled();
  });

  it("says Marcada, never paga, when the due date it pays on is ahead", async () => {
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: payment, error: undefined, response: new Response() });
    jest.setSystemTime(new Date(2026, 9, 30, 12));
    const user = await renderButton();

    await user.press(await screen.findByRole("button", { name: "Pagar fatura" }));

    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Fatura marcada para 15/11")).toBeOnTheScreen();
    expect(screen.queryByText("Fatura paga")).not.toBeOnTheScreen();
  });

  it("opens the pay sheet of the fatura's month to pay on another date", async () => {
    const user = await renderButton();

    await user.press(await screen.findByRole("link", { name: "Pagar em outra data" }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/bills/[id]/pay",
      params: { id: "card-1", month: "2026-11" },
    });
  });

  it.each([[{}], [{ payment_date: "2026-12-04" }]])(
    "is disabled with no link once paid or scheduled %p",
    async (dated) => {
      await renderButton([{ ...row, paid: true, ...dated }]);
      expect(await screen.findByRole("button", { name: "Pagar fatura" })).toBeDisabled();
      expect(screen.queryByRole("link", { name: "Pagar em outra data" })).not.toBeOnTheScreen();
    },
  );

  it("is disabled at a zero total", async () => {
    await renderButton([row], "0.00");
    expect(await screen.findByRole("button", { name: "Pagar fatura" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: "Pagar em outra data" })).not.toBeOnTheScreen();
  });
});
