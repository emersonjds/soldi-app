import { ApiError } from "./client";
import { problemMessage, problemType } from "./problem-message";

const FALLBACK = "Não foi possível salvar. Tente de novo.";

const rule = (slug: string) =>
  new ApiError(422, "The server's own words", [], `urn:soldi:error:${slug}`, "The server's own words");

describe("problemMessage", () => {
  it.each([
    ["fatura-paid", "Essa fatura já foi paga."],
    ["insufficient-cofrinho", "O cofrinho ficaria negativo."],
    ["archived-cofrinho", "Esse cofrinho está arquivado."],
    ["before-opening-date", "A data é anterior à abertura da conta."],
    ["future-resgate", "Resgate não pode ter data futura."],
    ["quota", "A conta chegou ao limite de 50.000 lançamentos."],
    ["series-shared-month", "Dois lançamentos da série caem no mesmo mês. Exclua um antes de mover a série."],
    ["bill-already-paid", "Essa conta já foi paga neste mês."],
    ["already-repeated", "Esse lançamento já se repete."],
    ["repeat-not-allowed-on-bill-payment", "Pagamento de conta fixa não se repete."],
    ["repeat-not-allowed-on-cofrinho-withdrawal", "Resgate não se repete."],
    ["rate-limited", "Muitas tentativas. Espere um pouco e tente de novo."],
  ])("says the %s rule in fixed copy", (slug, copy) => {
    expect(problemMessage(rule(slug), FALLBACK)).toBe(copy);
  });

  it("says a resgate keeps its category", () => {
    const error = new ApiError(422, "Invalid input", [{ field: "category_id", message: "a resgate stays in Resgate" }]);
    expect(problemMessage(error, FALLBACK)).toBe("Resgate fica sempre na categoria Resgate.");
  });

  it.each([
    ["an unknown rule", rule("brand-new-rule")],
    ["a rule named like an object key", rule("__proto__")],
    ["a problem without a type", new ApiError(500, "Internal Server Error")],
    ["a network failure", new TypeError("Network request failed")],
  ])("falls back on %s, never the server's text", (_case, error) => {
    expect(problemMessage(error, FALLBACK)).toBe(FALLBACK);
  });
});

describe("problemType", () => {
  it("names the rule a problem breaks", () => {
    expect(problemType(rule("wrong-password"))).toBe("wrong-password");
  });

  it("has no rule for a network failure", () => {
    expect(problemType(new TypeError("Network request failed"))).toBeUndefined();
  });
});
