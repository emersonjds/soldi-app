// Seeds a fresh user on the local soldi-api and prints Maestro's `-e` args. See docs/e2e.md.
import { seedStoreAccount } from "./store-seed.mjs";

const API = process.env.E2E_API_URL ?? "http://localhost:8080";
const METRO = "http://localhost:8081";
const PASSWORD = "Senha-forte-123";

const fail = (message) => {
  console.error(`e2e: ${message}`);
  process.exit(1);
};

const reachable = async (url) => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return response.ok;
  } catch {
    return false;
  }
};

if (!(await reachable(`${API}/api/health`))) {
  fail(`soldi-api is not answering at ${API}/api/health. Start it first (docs/e2e.md).`);
}
// A release build carries its own bundle: no Metro.
if (!process.env.E2E_RELEASE && !(await reachable(`${METRO}/status`))) {
  fail(`Metro is not answering at ${METRO}. Start it with \`bunx expo start\` (docs/e2e.md).`);
}

let cookie = "";

const call = async (method, path, body) => {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { "content-type": "application/json", cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) fail(`${method} ${path} → ${response.status} ${await response.text()}`);
  cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
  return response.status === 204 ? null : response.json();
};

const store = process.env.E2E_SEED === "store";
const email = `e2e+${Date.now()}@soldi.test`;
await call("POST", "/api/auth/sign-up", { email, password: PASSWORD });
await call("POST", "/api/onboarding", {
  opening_balance: store ? "3800.00" : "1500.00",
  opening_date: "2026-11-01",
});
await call("POST", "/api/me/tour-seen");
// The API's today (SOLDI_TODAY), which the device's month should match (docs/e2e.md).
const { today } = await call("GET", "/api/forecast");
const categories = await call("GET", "/api/categories");
if (store) {
  await seedStoreAccount({ call, categories, today });
  console.log(`-e E2E_EMAIL=${email} -e E2E_PASSWORD=${PASSWORD}`);
  process.exit(0);
}
const daily = categories.find((category) => category.kind === "daily");
if (!daily) fail("the new user has no daily category");
await call("POST", "/api/transactions", {
  date: "2026-11-10",
  amount: "42.50",
  kind: "daily",
  category_id: daily.id,
});
// A 12-month series after the API's today (SOLM-33): Editar shows its series block; balances up to today stay.
await call("POST", "/api/transactions", {
  date: "2026-11-15",
  amount: "39.90",
  kind: "daily",
  category_id: daily.id,
  note: "Netflix",
  repeat_months: 12,
  repeat_every: "month",
});

// One fixed and one variable bill (SOLM-65): they recur, so Mês shows "Contas do mês" in the device's month too.
const topLevelOneWord = (kind) =>
  categories.find(
    (category) =>
      category.kind === kind &&
      category.parent_id == null &&
      !category.is_card_group &&
      !category.is_savings &&
      !/\s/.test(category.name),
  );
const billCategory = topLevelOneWord("bill");
if (!billCategory) fail("the new user has no one-word top-level bill category");
await call("POST", "/api/bills", { name: "Aluguel", amount: "1200.00", due_day: 5, category_id: billCategory.id });
await call("POST", "/api/bills", {
  name: "Luz",
  amount: "180.00",
  due_day: 20,
  category_id: billCategory.id,
  variable: true,
});

// One word, so the unquoted `$(bun scripts/e2e-seed.mjs)` keeps it one argument; Lançar lists top-level ones only.
const chip = topLevelOneWord("daily");
if (!chip) fail("the new user has no one-word top-level daily category");

// One card and two spends on the 1st of the API's month (SOLM-63): the fatura of this month, R$ 312,40, closes the
// day after today (the 28th at most, then it reads Fechada) and is due two days later; another category than the
// chip so Para onde vai keeps its numbers.
const closingDay = Math.min(Number(today.slice(8, 10)) + 1, 28);
const card = await call("POST", "/api/bills", { name: "Nubank", due_day: closingDay + 2, closing_day: closingDay });
const firstOfMonth = `${today.slice(0, 7)}-01`;
const cardCategory = categories.find(
  (category) => category.kind === "daily" && category.id !== chip.id && !category.is_card_group && !category.is_savings,
);
for (const [date, amount, note] of [
  [firstOfMonth, "250.00", "Fone"],
  [firstOfMonth, "62.40", "iFood"],
]) {
  await call("POST", "/api/transactions", {
    date,
    amount,
    kind: "daily",
    category_id: cardCategory.id,
    card_id: card.id,
    note,
  });
}

console.log(
  `-e E2E_EMAIL=${email} -e E2E_PASSWORD=${PASSWORD} -e E2E_CATEGORY=${chip.name} -e E2E_BILL_CATEGORY=${billCategory.name}`,
);
