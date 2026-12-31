import type { Schemas } from "@/shared/api/client";

type Tier = Schemas["Tier"];

const TODAY = 10;

/** Projected balance and tier of 1–30 Nov 2026: salary on the 5th, red on the 23rd (fatura), worst on the 24th. */
const PROJECTION: [string, Tier][] = [
  ["310.40", "yellow"],
  ["268.90", "yellow"],
  ["231.40", "yellow"],
  ["205.10", "yellow"],
  ["4307.14", "green"],
  ["4120.60", "green"],
  ["2650.38", "light_green"],
  ["2588.18", "light_green"],
  ["1903.70", "light_green"],
  ["1842.10", "light_green"],
  ["1812.10", "light_green"],
  ["1782.10", "light_green"],
  ["1752.10", "light_green"],
  ["1722.10", "light_green"],
  ["1288.10", "light_green"],
  ["1258.10", "light_green"],
  ["1228.10", "light_green"],
  ["1198.10", "light_green"],
  ["1168.10", "light_green"],
  ["1138.10", "light_green"],
  ["1108.10", "light_green"],
  ["1078.10", "light_green"],
  ["-675.00", "red"],
  ["-705.00", "red"],
  ["-162.40", "light_red"],
  ["-192.40", "light_red"],
  ["-222.40", "light_red"],
  ["-252.40", "light_red"],
  ["-282.40", "light_red"],
  ["-312.40", "light_red"],
];

const days = PROJECTION.map(([projected, tier], index): Schemas["Day"] => {
  const dayNumber = index + 1;
  const future = dayNumber > TODAY;
  return {
    date: `2026-11-${String(dayNumber).padStart(2, "0")}`,
    income: "0.00",
    withdrawn: "0.00",
    bills: "0.00",
    daily: "0.00",
    previsto: "0.00",
    balance: future ? "1842.10" : projected,
    tier: future ? "light_green" : tier,
    projected_balance: projected,
    projected_tier: tier,
    is_today: dayNumber === TODAY,
    is_future: future,
  };
});

const bill = (row: Pick<Schemas["BillOfMonth"], "bill_id" | "name" | "icon" | "color" | "amount" | "due_date">) =>
  ({
    paid: false,
    overdue: false,
    lands_on: row.due_date,
    is_card: false,
    variable: false,
    adjusted: false,
    skipped: false,
    ...row,
  }) satisfies Schemas["BillOfMonth"];

/** Test-only: the Mês mock of §2.1a (Nov 2026, today 10/11). */
export const monthViewFixture: Schemas["MonthView"] = {
  month: "2026-11",
  days,
  balance_today: "1842.10",
  balance_today_tier: "light_green",
  totals: { income: "6361.60", spent: "4256.50", saved: "776.13", performance: "1328.97" },
  projected_balance: "-312.40",
  projected_tier: "light_red",
  bills_of_month: [
    {
      ...bill({
        bill_id: "bill-seguro",
        name: "Seguro Auto",
        icon: "car",
        color: "cat-5",
        amount: "380.00",
        due_date: "2026-11-02",
      }),
      paid: true,
      payment_date: "2026-11-02",
      transaction_id: "tx-seguro",
      lands_on: null,
    },
    {
      ...bill({
        bill_id: "bill-aluguel",
        name: "Aluguel",
        icon: "key-round",
        color: "cat-1",
        amount: "2259.56",
        due_date: "2026-11-05",
      }),
      paid: true,
      payment_date: "2026-11-05",
      transaction_id: "tx-aluguel",
      lands_on: null,
    },
    {
      ...bill({
        bill_id: "bill-luz",
        name: "Luz (Enel)",
        icon: "zap",
        color: "cat-4",
        amount: "284.10",
        due_date: "2026-11-15",
      }),
      variable: true,
    },
    bill({
      bill_id: "bill-internet",
      name: "Internet Fibra",
      icon: "wifi",
      color: "cat-3",
      amount: "149.90",
      due_date: "2026-11-15",
    }),
    {
      ...bill({
        bill_id: "bill-nubank",
        name: "Nubank",
        icon: "credit-card",
        color: "cat-7",
        amount: "1562.94",
        due_date: "2026-11-23",
      }),
      is_card: true,
    },
  ],
  savings: { saved: "776.13", rate_pct: "12.2" },
};
