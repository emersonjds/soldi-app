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
