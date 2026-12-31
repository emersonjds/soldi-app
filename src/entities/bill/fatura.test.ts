import { faturaDates, faturaStatus } from "./fatura";

describe("faturaDates", () => {
  it("closes in the due month when the card is due after it closes", () => {
    expect(faturaDates("2026-11", 8, 15)).toEqual({ closes: "2026-11-08", due: "2026-11-15" });
  });

  it("closes in the month before when the card is due on or before its closing day", () => {
    expect(faturaDates("2026-12", 25, 5)).toEqual({ closes: "2026-11-25", due: "2026-12-05" });
    expect(faturaDates("2027-01", 10, 10)).toEqual({ closes: "2026-12-10", due: "2027-01-10" });
  });

  it("clamps a day past the month's end to its last day", () => {
    expect(faturaDates("2027-03", 31, 10)).toEqual({ closes: "2027-02-28", due: "2027-03-10" });
    expect(faturaDates("2027-02", 20, 31)).toEqual({ closes: "2027-02-20", due: "2027-02-28" });
  });
});

describe("faturaStatus", () => {
  const unpaid = { paid: false, overdue: false, due_date: "2026-11-15" };

  it("is Paga once paid, whatever the dates", () => {
    expect(faturaStatus({ ...unpaid, paid: true }, "2026-11-08", "2026-11-01")).toBe("Paga");
  });

  it("is Marcada para its day while the payment is dated ahead, the year only when it is another", () => {
    const ahead = { paid: true, overdue: false, due_date: "2026-12-15", payment_date: "2026-12-20" };
    expect(faturaStatus(ahead, "2026-12-08", "2026-12-12")).toBe("Marcada para 20/12");
    expect(faturaStatus({ ...ahead, payment_date: "2027-01-04" }, "2026-12-08", "2026-12-31")).toBe(
      "Marcada para 04/01/2027",
    );
    expect(faturaStatus(ahead, "2026-12-08", "2026-12-20")).toBe("Paga");
  });

  it("is Vencida when the server says it is overdue", () => {
    expect(faturaStatus({ ...unpaid, overdue: true }, "2026-11-08", "2026-11-20")).toBe("Vencida");
  });

  it("is Aberta before its closing day and Fechada from it on", () => {
    expect(faturaStatus(unpaid, "2026-11-08", "2026-11-07")).toBe("Aberta");
    expect(faturaStatus(unpaid, "2026-11-08", "2026-11-08")).toBe("Fechada");
    expect(faturaStatus(undefined, "2026-11-08", "2026-12-01")).toBe("Fechada");
  });
});
