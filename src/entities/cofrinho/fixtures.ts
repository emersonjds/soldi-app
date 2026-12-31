import type { Schemas } from "@/shared/api/client";

const cofrinho = (name: string, color: string, balance: string, extra: Partial<Schemas["Cofrinho"]> = {}) =>
  ({
    category_id: `cof-${name}`,
    name,
    icon: "piggy-bank",
    color,
    balance,
    done: false,
    overdue: false,
    parent: false,
    ...extra,
  }) satisfies Schemas["Cofrinho"];

/** Test-only: the §2.1a Mês mock, 3 cofrinhos in API order. */
export const cofrinhosMockFixture: Schemas["Cofrinhos"] = {
  total_saved: "5450.00",
  saved_this_month: "776.13",
  items: [
    cofrinho("Reserva de emergência", "green", "3200.00", {
      target: "10000.00",
      deadline: "2027-10-31",
      progress_pct: "32.0",
      monthly_suggestion: "566.67",
    }),
    cofrinho("Viagem", "blue", "1450.00", { target: "5000.00", progress_pct: "29.0" }),
    cofrinho("Notebook", "purple", "800.00"),
  ],
};
