import { calendarDay } from "@/shared/lib/date";

import type { Bill, BillOfMonth } from "./model";
import { planReminders } from "./reminders";

const TODAY = "2026-11-10";

const bill = (id: string, extra: Partial<Bill> = {}): Bill => ({
  id,
  category_id: "category-1",
  name: id,
  amount: "100.00",
  due_day: 1,
  active: true,
  variable: false,
  ...extra,
});

const row = (billId: string, dueDate: string, extra: Partial<BillOfMonth> = {}): BillOfMonth => ({
  bill_id: billId,
  name: billId,
  icon: "home",
  color: "cat-1",
  amount: "100.00",
  due_date: dueDate,
  paid: false,
  overdue: false,
  is_card: false,
  variable: false,
  adjusted: false,
  skipped: false,
  ...extra,
});

const days = (reminders: ReturnType<typeof planReminders>) => reminders.map((reminder) => calendarDay(reminder.date));

describe("planReminders", () => {
  it("reminds the day before at 09:00 with the bill's name, amount and pay route", () => {
    const [reminder] = planReminders(
      [bill("rent", { name: "Aluguel" })],
      [row("rent", "2026-11-15", { name: "Aluguel", amount: "1500.00" })],
      TODAY,
      "day-before",
    );

    expect(calendarDay(reminder.date)).toBe("2026-11-14");
    expect([reminder.date.getHours(), reminder.date.getMinutes()]).toEqual([9, 0]);
    expect(reminder.title).toBe("Amanhã vence: Aluguel");
    expect(reminder.body).toBe("R$ 1.500,00 · Toque para pagar");
    expect(reminder.url).toBe("/bills/rent/pay?month=2026-11");
  });

  it("reminds on the due day at 09:00 with `Hoje vence`", () => {
    const [reminder] = planReminders(
      [bill("rent", { name: "Aluguel" })],
      [row("rent", "2026-11-15", { name: "Aluguel" })],
      TODAY,
      "due-day",
    );

    expect(calendarDay(reminder.date)).toBe("2026-11-15");
    expect(reminder.date.getHours()).toBe(9);
    expect(reminder.title).toBe("Hoje vence: Aluguel");
    expect(reminder.body).toMatch(/ · Toque para ver$/);
    expect(reminder.url).toBe("/bills");
  });

  it("skips paid, skipped, paused and empty-fatura bills", () => {
    const reminders = planReminders(
      [bill("paid"), bill("skipped"), bill("paused", { active: false }), bill("card", { closing_day: 3 })],
      [
        row("paid", "2026-11-15", { paid: true }),
        row("skipped", "2026-11-16", { skipped: true }),
        row("paused", "2026-11-17"),
        row("card", "2026-11-18", { is_card: true, amount: "0.00" }),
      ],
      TODAY,
      "day-before",
    );

    expect(reminders).toEqual([]);
  });

  it("reminds nothing of a row paid with a date ahead", () => {
    const rows = [row("gas", "2026-11-20", { paid: true, payment_date: "2026-11-18" })];

    expect(planReminders([bill("gas")], rows, TODAY, "day-before")).toEqual([]);
    expect(planReminders([bill("gas")], rows, TODAY, "due-day")).toEqual([]);
  });

  it("reminds of a card's fatura and opens the card", () => {
    const [reminder] = planReminders(
      [bill("nubank", { name: "Nubank", closing_day: 3, amount: null })],
      [row("nubank", "2026-11-20", { name: "Nubank", amount: "842.10", is_card: true })],
      TODAY,
      "day-before",
    );

    expect(reminder.title).toBe("Amanhã vence a fatura do Nubank");
    expect(reminder.body).toBe("R$ 842,10 · Toque para ver");
    expect(reminder.url).toBe("/cards/nubank");
  });

  it("groups same-day bills into one reminder with the total, opening the bills list", () => {
    const reminders = planReminders(
      [bill("rent"), bill("power"), bill("nubank", { closing_day: 3 })],
      [
        row("rent", "2026-11-25", { amount: "1500.00" }),
        row("power", "2026-11-25", { amount: "200.00" }),
        row("nubank", "2026-11-25", { amount: "430.00", is_card: true }),
      ],
      TODAY,
      "day-before",
    );

    expect(reminders).toHaveLength(1);
    expect(reminders[0].title).toBe("Amanhã vencem 3 contas");
    expect(reminders[0].body).toBe("R$ 2.130,00 no total · Toque para ver");
    expect(reminders[0].url).toBe("/bills");
  });

  it("never returns two reminders on the same date, sorted by date", () => {
    const reminders = planReminders(
      [bill("late"), bill("early"), bill("early-twin")],
      [row("late", "2026-11-30"), row("early", "2026-11-12"), row("early-twin", "2026-11-12")],
      TODAY,
      "due-day",
    );

    expect(days(reminders)).toEqual(["2026-11-12", "2026-11-30"]);
  });

  it("counts a row repeated in two month views once", () => {
    const [reminder] = planReminders(
      [bill("rent", { name: "Aluguel" })],
      [row("rent", "2026-11-15", { name: "Aluguel" }), row("rent", "2026-11-15", { name: "Aluguel" })],
      TODAY,
      "day-before",
    );

    expect(reminder.title).toBe("Amanhã vence: Aluguel");
  });

  it("skips a due date before tomorrow and past the next 31 days", () => {
    const reminders = planReminders(
      [bill("past"), bill("today"), bill("tomorrow"), bill("last"), bill("beyond")],
      [
        row("past", "2026-11-09"),
        row("today", "2026-11-10"),
        row("tomorrow", "2026-11-11"),
        row("last", "2026-12-11"),
        row("beyond", "2026-12-12"),
      ],
      TODAY,
      "day-before",
    );

    expect(days(reminders)).toEqual(["2026-11-10", "2026-12-10"]);
  });

  it("keeps today's bill on the due day, so opening the app before 09:00 still reminds", () => {
    const reminders = planReminders(
      [bill("yesterday"), bill("today")],
      [row("yesterday", "2026-11-09"), row("today", TODAY)],
      TODAY,
      "due-day",
    );

    expect(days(reminders)).toEqual([TODAY]);
  });

  it("returns at most 31 reminders when a bill is due every day", () => {
    const bills = Array.from({ length: 40 }, (_, index) => bill(`bill-${index}`));
    const rows = bills.map((dailyBill, index) => row(dailyBill.id, calendarDay(new Date(2026, 10, 11 + index))));

    expect(planReminders(bills, rows, TODAY, "due-day")).toHaveLength(31);
  });

  it("follows the month's clamped due date of a bill due on the 31st", () => {
    const [reminder] = planReminders([bill("rent", { due_day: 31 })], [row("rent", "2026-11-30")], TODAY, "day-before");

    expect(calendarDay(reminder.date)).toBe("2026-11-29");
  });
});
