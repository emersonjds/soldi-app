import type { Schemas } from "@/shared/api/client";

const category = (name: string, kind: Schemas["CategoryKind"], icon: string, color: string): Schemas["Category"] => ({
  id: `cat-${name}`,
  name,
  kind,
  icon,
  color,
  is_savings: false,
  is_card_group: false,
});

const salary = category("Salário", "income", "briefcase", "green");
const market = category("Mercado", "daily", "cart", "orange");
const transport = category("Transporte", "daily", "car", "blue");
const leisure = category("Lazer", "daily", "film", "purple");
const housing = category("Aluguel & Condomínio", "bill", "home", "brown");
const energy = category("Energia", "bill", "zap", "yellow");

const entry = (
  id: string,
  date: string,
  amount: string,
  entryCategory: Schemas["Category"],
  note: string,
  extra: Partial<Schemas["Transaction"]> = {},
): Schemas["Transaction"] => ({ id, date, amount, kind: entryCategory.kind, category: entryCategory, note, ...extra });

/** Test-only: the §2.1a Mês mock, today 2026-11-10; the 20/11 rows are future ("Previsto"). API order, newest first. */
export const transactionsMockFixture: Schemas["Transaction"][] = [
  entry("tx-14", "2026-11-20", "284.10", energy, "Luz (Enel)", { recurring_bill_id: "bill-luz" }),
  entry("tx-13", "2026-11-20", "149.90", housing, "Internet Fibra", { recurring_bill_id: "bill-internet" }),
  entry("tx-12", "2026-11-10", "184.31", market, "Pão de Açúcar"),
  entry("tx-11", "2026-11-10", "23.90", transport, "Uber"),
  entry("tx-10", "2026-11-10", "18.50", leisure, "Cinema"),
  entry("tx-09", "2026-11-10", "12.00", market, "Padaria"),
  entry("tx-08", "2026-11-09", "55.90", leisure, "Netflix", {
    series: {
      id: "series-netflix",
      position: 3,
      total: 12,
      last_date: "2027-08-09",
      every: "month",
      open_ended: false,
    },
  }),
  entry("tx-07", "2026-11-09", "42.50", market, "Feira Livre"),
  entry("tx-06", "2026-11-09", "31.20", transport, "Metrô"),
  entry("tx-05", "2026-11-07", "56.80", market, "Hortifruti"),
  entry("tx-04", "2026-11-07", "89.00", leisure, "Restaurante"),
  entry("tx-03", "2026-11-07", "60.00", transport, "Combustível"),
  entry("tx-02", "2026-11-05", "6361.60", salary, "Salário"),
  entry("tx-01", "2026-11-05", "2259.56", housing, "Aluguel", { recurring_bill_id: "bill-aluguel" }),
];
