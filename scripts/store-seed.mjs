// Invented data for the store screenshots: no real person, bank or brand. Run by e2e-seed.mjs with E2E_SEED=store.
const PREVIOUS_MONTH_SPENDING = [
  [3, "298.10", "Mercado", "Compra do mês"],
  [6, "74.00", "Comer fora", "Almoço em família"],
  [9, "165.00", "Combustível", null],
  [12, "214.35", "Mercado", null],
  [15, "58.00", "Lazer", "Cinema"],
  [19, "79.90", "Pets", "Ração"],
  [22, "231.60", "Mercado", null],
  [25, "96.40", "Comer fora", "Jantar"],
];

const CURRENT_MONTH_SPENDING = [
  [1, "287.45", "Mercado", "Compra do mês"],
  [2, "68.50", "Comer fora", "Almoço"],
  [4, "170.00", "Combustível", null],
  [7, "46.75", "Farmácia", null],
  [9, "192.20", "Mercado", null],
  [12, "62.00", "Lazer", "Cinema"],
  [14, "94.00", "Comer fora", "Jantar"],
  [16, "89.90", "Pets", "Ração"],
  [18, "129.90", "Presentes", "Aniversário da Bia"],
  [20, "176.30", "Mercado", "Feira e mercado"],
  [21, "57.80", "Comer fora", "Padaria"],
  [24, "150.00", "Combustível", null],
  [27, "83.40", "Mercado", null],
];

const BILLS = [
  { name: "Aluguel", amount: "1450.00", due_day: 5, category: "Aluguel" },
  { name: "Condomínio", amount: "380.00", due_day: 8, category: "Condomínio" },
  { name: "Plano de saúde", amount: "289.00", due_day: 10, category: "Plano de saúde" },
  { name: "Luz", amount: "164.30", due_day: 15, category: "Luz", variable: true },
  { name: "Internet", amount: "99.90", due_day: 20, category: "Internet" },
  { name: "Curso de inglês", amount: "180.00", due_day: 26, category: "Cursos" },
  { name: "Academia", amount: "89.90", due_day: 28, category: "Saúde" },
];

export const seedStoreAccount = async ({ call, categories, today }) => {
  const thisMonth = today.slice(0, 7);
  const dayBefore = new Date(`${thisMonth}-01T12:00:00Z`);
  dayBefore.setUTCDate(0);
  const previousMonth = dayBefore.toISOString().slice(0, 7);
  const dateIn = (month, day) => `${month}-${String(day).padStart(2, "0")}`;
  const categoryNamed = (name, kind) => {
    const found = categories.find((category) => category.name === name && (!kind || category.kind === kind));
    if (!found) throw new Error(`no default category named ${name}`);
    return found;
  };
  const spend = (date, amount, category, note, extra) =>
    call("POST", "/api/transactions", { date, amount, kind: category.kind, category_id: category.id, note, ...extra });

  await call("PATCH", "/api/me", { name: "Marina" });
  await call("PATCH", "/api/settings", { daily_estimate: "50.00", daily_estimate_on: true });

  // Two default categories carry the names of real companies.
  for (const brand of ["iFood", "Uber"]) await call("DELETE", `/api/categories/${categoryNamed(brand).id}`);

  await spend(dateIn(previousMonth, 5), "5200.00", categoryNamed("Salário"), "Salário", {
    repeat_months: 24,
    repeat_every: "month",
  });

  for (const [day, amount, name, note] of PREVIOUS_MONTH_SPENDING) {
    await spend(dateIn(previousMonth, day), amount, categoryNamed(name, "daily"), note);
  }
  for (const [day, amount, name, note] of CURRENT_MONTH_SPENDING) {
    const date = dateIn(thisMonth, day);
    if (date <= today) await spend(date, amount, categoryNamed(name, "daily"), note);
  }

  for (const { category, ...bill } of BILLS) {
    const created = await call("POST", "/api/bills", { ...bill, category_id: categoryNamed(category, "bill").id });
    const date = dateIn(thisMonth, bill.due_day);
    if (date <= today) await call("POST", `/api/bills/${created.id}/pay`, { date, amount: bill.amount });
  }

  const savings = categories.find((category) => category.is_savings && !category.parent_id);
  const nextYear = Number(thisMonth.slice(0, 4)) + 1;
  for (const [name, icon, target, deadline, saved, monthly] of [
    ["Viagem de férias", "plane", "4500.00", `${nextYear}-07-01`, "2100.00", "300.00"],
    ["Reserva de emergência", "shield", "9000.00", `${nextYear}-12-01`, "3600.00", "250.00"],
  ]) {
    const cofrinho = await call("POST", "/api/categories", {
      name,
      icon,
      kind: "bill",
      parent_id: savings.id,
      target,
      deadline,
    });
    await spend(dateIn(previousMonth, 5), saved, cofrinho, null);
    await spend(dateIn(thisMonth, 1), monthly, cofrinho, null, { repeat_months: 12, repeat_every: "month" });
  }
};
