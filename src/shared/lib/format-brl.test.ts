import { formatBRL } from "./format-brl";

describe("formatBRL", () => {
  it("formats a decimal string as pt-BR currency", () => {
    expect(formatBRL("1234.5")).toBe("R$\u00a01.234,50");
  });

  it("formats zero", () => {
    expect(formatBRL("0")).toBe("R$\u00a00,00");
  });

  it("formats negative zero as zero", () => {
    expect(formatBRL("-0.00")).toBe("R$\u00a00,00");
  });

  it("formats a negative amount", () => {
    expect(formatBRL("-50.25")).toBe("-R$\u00a050,25");
  });
});
