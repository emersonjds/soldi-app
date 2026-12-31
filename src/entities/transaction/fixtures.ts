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

const economia = { ...category("Economia", "bill", "piggy-bank", "green"), is_savings: true };
const resgate = { ...category("Resgate", "income", "undo-2", "green"), is_savings: true };
const viagem = { ...category("Viagem", "bill", "plane", "green"), parent_id: economia.id };
const notebook = { ...category("Notebook", "bill", "laptop", "green"), parent_id: economia.id };

/** Test-only: Economia with two cofrinhos, the income side `Resgate`, and one plain category per kind. */
export const savingsCategoriesFixture: Schemas["Category"][] = [
  resgate,
  economia,
  viagem,
  notebook,
  housing,
  energy,
  salary,
  market,
];

/** Test-only: money put away and taken back on 2026-11-09, without notes. */
export const savingsEntriesFixture = {
  deposit: entry("tx-deposit", "2026-11-09", "100.00", viagem, ""),
  freeDeposit: entry("tx-free-deposit", "2026-11-09", "80.00", economia, ""),
  withdrawal: entry("tx-withdrawal", "2026-11-09", "60.00", resgate, "", { cofrinho_id: viagem.id }),
  freeWithdrawal: entry("tx-free-withdrawal", "2026-11-09", "40.00", resgate, "", { cofrinho_id: economia.id }),
};
