import type { Schemas } from "@/shared/api/client";

const share = (
  name: string,
  kind: Schemas["CategoryKind"],
  icon: string,
  color: string,
  amount: string,
  pct: string,
): Schemas["CategoryShare"] => ({
  category_id: `cat-${name}`,
  name,
  icon,
  color,
  kind,
  amount,
  pct,
  previous_amount: "0.00",
});

/** Test-only: the §2.1a Mês mock, Nov 2026; spending adds up to Saídas R$ 4.256,50. */
export const categoryReportMockFixture: Schemas["CategoryReport"] = {
  month: "2026-11",
  spent_total: "4256.50",
  income_total: "6361.60",
  saved: "776.13",
  spending: [
    share("Aluguel & Condomínio", "bill", "home", "brown", "2259.56", "53.1"),
    share("Mercado", "daily", "cart", "orange", "980.40", "23.0"),
    share("Transporte", "daily", "car", "blue", "312.04", "7.3"),
    share("Energia", "bill", "zap", "yellow", "284.10", "6.7"),
    share("Lazer", "daily", "film", "purple", "270.50", "6.4"),
    share("Internet", "bill", "wifi", "cyan", "149.90", "3.5"),
  ],
  income: [share("Salário", "income", "briefcase", "green", "6361.60", "100.0")],
  groups: [],
};

const savingsMonth = (month: string, income: string, saved: string, rate: string | null, forecast = false) =>
  ({
    month,
    income,
    deposited: saved,
    withdrawn: "0.00",
    saved,
    rate_pct: rate,
    forecast,
  }) satisfies Schemas["SavingsMonth"];

/** Test-only: the §2.1c Meu ano mock, Nov 2026 is the current month and December is still a forecast. */
export const savingsYearFixture = (year: number): Schemas["SavingsYear"] => ({
  year,
  income_total: "63721.20",
  deposited_total: "5116.13",
  withdrawn_total: "0.00",
  saved_total: "5116.13",
  rate_pct: "8.5",
  months: [
    savingsMonth(`${year}-01`, "5800.00", "210.00", "3.6"),
    savingsMonth(`${year}-02`, "5800.00", "300.00", "5.2"),
    savingsMonth(`${year}-03`, "5800.00", "320.00", "5.5"),
    savingsMonth(`${year}-04`, "5800.00", "350.00", "6.0"),
    savingsMonth(`${year}-05`, "5800.00", "400.00", "6.9"),
    savingsMonth(`${year}-06`, "7200.00", "1150.00", "16.0"),
    savingsMonth(`${year}-07`, "5800.00", "0.00", "0.0"),
    savingsMonth(`${year}-08`, "5850.00", "480.00", "8.2"),
    savingsMonth(`${year}-09`, "6000.00", "520.00", "8.7"),
    savingsMonth(`${year}-10`, "5921.20", "610.00", "10.3"),
    savingsMonth(`${year}-11`, "6500.00", "776.13", "11.9"),
    savingsMonth(`${year}-12`, "6361.60", "0.00", null, true),
  ],
});
