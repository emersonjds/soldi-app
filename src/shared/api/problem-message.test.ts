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
    ["future-guardar", "Guardar não pode ter data futura."],
    ["quota", "A conta chegou ao limite de 50.000 lançamentos."],
    ["bill-limit", "Você chegou ao limite de 300 contas e cartões, contando os excluídos. Edite um que já existe."],
    ["category-limit", "Você chegou ao limite de 500 categorias, contando as excluídas. Edite uma que já existe."],
    ["cofrinho-limit", "Você chegou ao limite de 100 cofrinhos, contando os excluídos. Edite um que já existe."],
    ["series-shared-month", "Dois lançamentos da série caem no mesmo mês. Exclua um antes de mover a série."],
    ["bill-already-paid", "Essa conta já foi paga neste mês."],
    ["already-repeated", "Esse lançamento já se repete."],
    ["repeat-not-allowed-on-bill-payment", "Pagamento de conta fixa não se repete."],
    ["repeat-not-allowed-on-cofrinho-withdrawal", "Resgate não se repete."],
    ["rate-limited", "Muitas tentativas. Espere um pouco e tente de novo."],
    ["cofrinho-not-empty", "Esvazie o cofrinho antes de excluir."],
    ["cofrinho-has-bill", "Uma conta fixa usa este cofrinho."],
    ["category-has-entries", "Tem lançamentos: não dá para mover para Economia."],
    ["cofrinho-stays", "Um cofrinho fica sempre em Economia."],
    ["nested-subcategory", "Uma subcategoria não pode ter subcategorias."],
    ["kind-locked", "Essa categoria não muda de tipo."],
    ["category-has-bills", "Uma conta fixa usa esta categoria: ela não vira Diário."],
    ["category-has-card-entries", "Tem compras no cartão nesta categoria: ela fica em Diário."],
    ["color-taken", "Outra categoria deste tipo já usa essa cor."],
    ["palette-full", "Limite de 24 categorias principais neste tipo. Crie como subcategoria ou exclua uma."],
  ])("says the %s rule in fixed copy", (slug, copy) => {
    expect(problemMessage(rule(slug), FALLBACK)).toBe(copy);
  });

  it("says a resgate keeps its category", () => {
    const error = new ApiError(422, "Invalid input", [{ field: "category_id", message: "a resgate stays in Resgate" }]);
    expect(problemMessage(error, FALLBACK)).toBe("Resgate fica sempre na categoria Resgate.");
  });

  it("says a bill cannot end before its paid months", () => {
    const error = new ApiError(422, "Invalid input", [{ field: "last_month", message: "must keep the paid months" }]);
    expect(problemMessage(error, FALLBACK)).toBe("Não dá para encerrar antes dos meses já pagos.");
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
