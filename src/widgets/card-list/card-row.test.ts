import type { BillOfMonth, Card } from "@/entities/bill/model";

import { byDateThenName, cardMonths, cardRow, type Fatura } from "./card-row";

const NUBANK: Card = {
  id: "nubank",
  category_id: "cards",
  name: "Nubank",
  amount: null,
  closing_day: 3,
  due_day: 10,
  active: true,
  variable: false,
};

const money = (amount: string) => `R$ ${amount.replace(".", ",")}`;

const monthRow = (due_date: string, rest: Partial<BillOfMonth> = {}): BillOfMonth => ({
  bill_id: NUBANK.id,
  name: NUBANK.name,
  icon: "credit-card",
  color: "cat-13",
  amount: "0.00",
  due_date,
  paid: false,
  overdue: false,
  is_card: true,
  variable: false,
  adjusted: false,
  skipped: false,
  ...rest,
});

const fatura = (total: string, rest: Partial<Fatura> = {}): Fatura => ({ total, paid: "0.00", next: "0.00", ...rest });
const paidOn = (due: string, date: string, total: string, paid = total) =>
  fatura(total, { paid, row: monthRow(due, { paid: true, payment_date: date, amount: paid }) });

const rowOf = (today: string, faturas: Record<string, Fatura>, card: Partial<Card> = {}) =>
  cardRow({ ...NUBANK, ...card }, (month) => faturas[month], today, money);

describe("cardMonths", () => {
  it.each([
    ["2027-01-02", 3, 10, ["2026-12", "2027-01"]],
    ["2027-01-03", 3, 10, ["2027-01", "2027-02"]],
    ["2026-12-20", 28, 5, ["2026-12", "2027-01"]],
    ["2026-12-28", 28, 5, ["2027-01", "2027-02"]],
  ])("on %s a card closing %i and due %i needs %j", (today, closing_day, due_day, months) => {
    expect(cardMonths({ ...NUBANK, closing_day, due_day }, today)).toEqual(months);
  });
});

describe("cardRow", () => {
  it("leads with the gathering fatura when nothing closed waits", () => {
    const row = rowOf("2026-12-20", { "2026-12": fatura("0.00"), "2027-01": fatura("240.00") });

    expect(row).toMatchObject({
      amount: "240.00",
      date: "2027-01-10",
      when: "Sai do saldo dia 10/01",
      gathering: undefined,
      until: "Entram compras até 02/01",
      notes: [],
      incomplete: false,
      label: "Nubank: R$ 240,00, sai do saldo dia 10/01. Abrir fatura",
    });
    expect(row.bill).toMatchObject({
      bill_id: "nubank",
      name: "Nubank",
      due_date: "2027-01-10",
      amount: "240.00",
      is_card: true,
      paid: false,
      skipped: false,
    });
  });

  it("leads with the closed one waiting and keeps what gathers on its own line", () => {
    const closed = monthRow("2027-01-10", { amount: "240.00" });
    const row = rowOf("2027-01-05", { "2027-01": fatura("240.00", { row: closed }), "2027-02": fatura("80.00") });

    expect(row).toMatchObject({
      amount: "240.00",
      date: "2027-01-10",
      when: "Sai do saldo dia 10/01 · fatura fechada",
      gathering: "Juntando para 10/02: R$ 80,00",
      until: "Entram compras até 02/02",
      label: "Nubank: R$ 240,00, sai do saldo dia 10/01, fatura fechada; juntando R$ 80,00 para 10/02. Abrir fatura",
    });
    expect(row.bill).toBe(closed);
  });

  it("shows R$ 0,00 with the same lines when no purchase was made", () => {
    expect(rowOf("2026-12-20", { "2026-12": fatura("0.00"), "2027-01": fatura("0.00") })).toMatchObject({
      amount: "0.00",
      when: "Sai do saldo dia 10/01",
      until: "Entram compras até 02/01",
      notes: [],
    });
  });

  it("never leads with an empty closed fatura", () => {
    expect(rowOf("2027-01-05", { "2027-01": fatura("0.00"), "2027-02": fatura("80.00") })).toMatchObject({
      amount: "80.00",
      when: "Sai do saldo dia 10/02",
      gathering: undefined,
      notes: [],
    });
  });

  it("says when the last fatura left, by its payment date", () => {
    const faturas = { "2027-01": paidOn("2027-01-10", "2027-01-10", "240.00"), "2027-02": fatura("80.00") };
    expect(rowOf("2027-01-10", faturas)).toMatchObject({
      amount: "80.00",
      when: "Sai do saldo dia 10/02",
      notes: ["Fatura de janeiro saiu dia 10/01: R$ 240,00"],
    });

    const early = { ...faturas, "2027-01": paidOn("2027-01-10", "2027-01-06", "240.00") };
    expect(rowOf("2027-01-07", early).notes).toEqual(["Fatura de janeiro saiu dia 06/01: R$ 240,00"]);
  });

  it("keeps a fatura paid early in the lead until it closes (M1)", () => {
    const january = paidOn("2027-01-15", "2027-01-02", "500.00");
    const card = { closing_day: 5, due_day: 15 };

    expect(rowOf("2027-01-04", { "2026-12": fatura("0.00"), "2027-01": january }, card)).toMatchObject({
      amount: "500.00",
      date: "2027-01-02",
      when: "Saiu do saldo dia 02/01",
      until: "Entram compras até 04/01",
      notes: [],
    });
    expect(rowOf("2027-01-05", { "2027-01": january, "2027-02": fatura("0.00") }, card)).toMatchObject({
      amount: "0.00",
      when: "Sai do saldo dia 15/02",
      notes: ["Fatura de janeiro saiu dia 02/01: R$ 500,00"],
    });
  });

  it("says what left early and what passed on while a part paid fatura still gathers", () => {
    const faturas = {
      "2026-12": fatura("0.00"),
      "2027-01": paidOn("2027-01-15", "2027-01-02", "500.00", "200.00"),
    };

    expect(rowOf("2027-01-04", faturas, { closing_day: 5, due_day: 15 })).toMatchObject({
      amount: "500.00",
      date: "2027-01-02",
      when: "R$ 200,00 saiu do saldo dia 02/01",
      until: "Entram compras até 04/01",
      notes: ["R$ 300,00 foi para a fatura de fevereiro"],
      label: "Nubank: R$ 500,00, R$ 200,00 saiu do saldo dia 02/01. Abrir fatura",
    });
  });

  it("orders and words a payment dated ahead by its own date", () => {
    const faturas = { "2027-01": paidOn("2027-01-10", "2027-01-08", "240.00"), "2027-02": fatura("80.00") };

    expect(rowOf("2027-01-05", faturas)).toMatchObject({
      date: "2027-01-08",
      when: "Marcada para 08/01 · fatura fechada",
      gathering: "Juntando para 10/02: R$ 80,00",
      label: "Nubank: R$ 240,00, marcada para 08/01, fatura fechada; juntando R$ 80,00 para 10/02. Abrir fatura",
    });
  });

  it("says what a part paid fatura passed on", () => {
    const faturas = {
      "2027-01": paidOn("2027-01-10", "2027-01-06", "500.00", "300.00"),
      "2027-02": fatura("280.00"),
    };

    expect(rowOf("2027-01-07", faturas)).toMatchObject({
      amount: "280.00",
      notes: ["Fatura de janeiro saiu dia 06/01: R$ 300,00", "R$ 200,00 foi para a fatura de fevereiro"],
    });
  });

  it("leads with the next one when the closed fatura is out of the balance", () => {
    const january = fatura("240.00", { row: monthRow("2027-01-10", { skipped: true }) });

    expect(rowOf("2027-01-05", { "2027-01": january, "2027-02": fatura("320.00") })).toMatchObject({
      amount: "320.00",
      when: "Sai do saldo dia 10/02",
      gathering: undefined,
      notes: ["Fatura de janeiro fora do saldo · passou para fevereiro"],
    });
  });

  it("moves to the month after when the gathering fatura itself is out of the balance", () => {
    const january = fatura("240.00", { next: "290.00", row: monthRow("2027-01-10", { skipped: true }) });
    const row = rowOf("2026-12-20", { "2026-12": fatura("0.00"), "2027-01": january });

    expect(row).toMatchObject({
      amount: "290.00",
      when: "Sai do saldo dia 10/02",
      until: "Entram compras até 02/01",
      notes: ["Fatura de janeiro fora do saldo · passou para fevereiro"],
    });
    expect(row.bill).toMatchObject({ due_date: "2027-02-10", skipped: false });
  });

  it("clamps both days to a short month", () => {
    const row = rowOf("2027-02-10", { "2027-02": fatura("50.00") }, { closing_day: 30, due_day: 31 });

    expect(row).toMatchObject({ when: "Sai do saldo dia 28/02", until: "Entram compras até 27/02" });
  });

  it("takes the due day in the month after the closing when it comes first", () => {
    const row = rowOf(
      "2026-12-28",
      { "2027-01": fatura("240.00"), "2027-02": fatura("10.00") },
      { closing_day: 28, due_day: 5 },
    );

    expect(row).toMatchObject({
      when: "Sai do saldo dia 05/01 · fatura fechada",
      gathering: "Juntando para 05/02: R$ 10,00",
      until: "Entram compras até 27/01",
    });
  });

  it("keeps the computed dates when a total is unavailable", () => {
    expect(rowOf("2026-12-20", { "2026-12": fatura("0.00") })).toMatchObject({
      amount: undefined,
      date: "2027-01-10",
      when: "Sai do saldo dia 10/01",
      incomplete: true,
      label: "Nubank: valor indisponível, sai do saldo dia 10/01. Abrir fatura",
    });
    expect(rowOf("2027-01-05", { "2027-02": fatura("80.00") })).toMatchObject({
      amount: undefined,
      date: "2027-01-10",
      when: "Sai do saldo dia 10/01 · fatura fechada",
      incomplete: true,
    });
    expect(rowOf("2027-01-05", { "2027-01": fatura("240.00") })).toMatchObject({
      amount: "240.00",
      gathering: "Juntando para 10/02: —",
      incomplete: true,
    });
    expect(rowOf("2027-01-20", { "2027-02": fatura("80.00") })).toMatchObject({ amount: "80.00", incomplete: false });
  });
});

describe("byDateThenName", () => {
  it("orders by the day the money leaves, then by name in Portuguese", () => {
    const named = (name: string, due_day: number) =>
      rowOf("2026-12-20", { "2026-12": fatura("0.00"), "2027-01": fatura("1.00") }, { name, due_day });
    const rows = [named("Zeta", 10), named("Itaú", 15), named("Água", 10), named("Banco", 10)];

    expect(rows.sort(byDateThenName).map(({ card }) => card.name)).toEqual(["Água", "Banco", "Zeta", "Itaú"]);
  });
});
