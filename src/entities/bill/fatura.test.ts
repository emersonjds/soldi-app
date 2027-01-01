import { faturaCloses, faturaDue, faturaLine, faturaStatus } from "./fatura";

describe("faturaCloses", () => {
  it("closes in the due month when the card is due after it closes", () => {
    expect(faturaCloses("2026-11", 8, 15)).toBe("2026-11-08");
  });

  it("closes in the month before when the card is due on or before its closing day", () => {
    expect(faturaCloses("2026-12", 25, 5)).toBe("2026-11-25");
    expect(faturaCloses("2027-01", 10, 10)).toBe("2026-12-10");
  });

  it("clamps a day past the month's end to its last day", () => {
    expect(faturaCloses("2027-03", 31, 10)).toBe("2027-02-28");
  });
});

describe("faturaDue", () => {
  it.each([
    ["before the closing day", "2026-11-07", 8, 15, "2026-11-15"],
    ["on the closing day", "2026-11-08", 8, 15, "2026-12-15"],
    ["due the month after it closes", "2026-11-24", 25, 5, "2026-12-05"],
    ["closed, due two months on", "2026-11-25", 25, 5, "2027-01-05"],
    ["due day past the month's end", "2027-02-10", 20, 31, "2027-02-28"],
  ])("places a purchase made %s", (_when, date, closingDay, dueDay, due) => {
    expect(faturaDue(date, closingDay, dueDay)).toBe(due);
  });
});

const unpaid = { paid: false, skipped: false, due_date: "2026-11-15" };
const paidOn = (paymentDate: string) => ({ ...unpaid, paid: true, payment_date: paymentDate });

describe("faturaStatus", () => {
  it("is Paga once paid", () => {
    expect(faturaStatus(paidOn("2026-11-15"), "2026-11-20")).toBe("Paga");
  });

  it("is Marcada para its day while the payment is dated ahead, the year only when it is another", () => {
    const december = { ...unpaid, paid: true, due_date: "2026-12-15" };
    expect(faturaStatus({ ...december, payment_date: "2026-12-20" }, "2026-12-12")).toBe("Marcada para 20/12");
    expect(faturaStatus({ ...december, payment_date: "2027-01-04" }, "2026-12-31")).toBe("Marcada para 04/01/2027");
    expect(faturaStatus({ ...december, payment_date: "2026-12-20" }, "2026-12-20")).toBe("Paga");
  });

  it("has no word of its own while the day is ahead, open or closed", () => {
    expect(faturaStatus(unpaid, "2026-11-07")).toBeUndefined();
    expect(faturaStatus(unpaid, "2026-11-10")).toBeUndefined();
    expect(faturaStatus(undefined, "2026-11-10")).toBeUndefined();
  });
});

describe("faturaLine", () => {
  const fatura = { month: "2026-11", total: "500.00", paid: "0.00" };

  it.each([
    ["the day ahead", fatura, unpaid, "Entra dia 15/11"],
    ["settled", { ...fatura, paid: "500.00" }, paidOn("2026-11-15"), "Paga"],
    ["scheduled", { ...fatura, paid: "500.00" }, paidOn("2026-11-25"), "Marcada para 25/11"],
    [
      "part paid",
      { ...fatura, paid: "300.00" },
      paidOn("2026-11-15"),
      "Pagou R$ 300,00 · R$ 200,00 vai para a fatura de dezembro",
    ],
    [
      "scheduled in part",
      { ...fatura, paid: "300.00" },
      paidOn("2026-11-25"),
      "Marcada para 25/11: R$ 300,00 · R$ 200,00 vai para a fatura de dezembro",
    ],
    ["deleted", fatura, { ...unpaid, skipped: true }, "R$ 500,00 foi para a fatura de dezembro"],
    [
      "deleted in December",
      { ...fatura, month: "2026-12" },
      { ...unpaid, skipped: true },
      "R$ 500,00 foi para a fatura de janeiro",
    ],
  ])("words a fatura %s", (_state, answered, row, line) => {
    expect(faturaLine(answered, row, "2026-11-20").replace(/\u00a0/g, " ")).toBe(line);
  });
});
