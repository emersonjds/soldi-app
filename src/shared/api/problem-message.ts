import { ApiError } from "./client";

/** The rules soldi-api's transactions and categories endpoints refuse with (`urn:soldi:error:<slug>`), in fixed pt-BR copy. */
const RULE_COPY = new Map(
  Object.entries({
    "duplicate-name": "Já existe um cofrinho com esse nome.",
    "fatura-paid": "Essa fatura já foi paga.",
    "insufficient-cofrinho": "O cofrinho ficaria negativo.",
    "archived-cofrinho": "Esse cofrinho está arquivado.",
    "before-opening-date": "A data é anterior à abertura da conta.",
    "future-resgate": "Resgate não pode ter data futura.",
    "future-guardar": "Guardar não pode ter data futura.",
    quota: "A conta chegou ao limite de 50.000 lançamentos.",
    "bill-limit": "Você chegou ao limite de 300 contas e cartões, contando os excluídos. Edite um que já existe.",
    "category-limit": "Você chegou ao limite de 500 categorias, contando as excluídas. Edite uma que já existe.",
    "cofrinho-limit": "Você chegou ao limite de 100 cofrinhos, contando os excluídos. Edite um que já existe.",
    "series-shared-month": "Dois lançamentos da série caem no mesmo mês. Exclua um antes de mover a série.",
    "bill-already-paid": "Essa conta já foi paga neste mês.",
    "month-outside-bill": "Este mês não tem esta conta.",
    "bill-ended": "Essa conta terminou antes deste mês.",
    "already-repeated": "Esse lançamento já se repete.",
    "repeat-not-allowed-on-bill-payment": "Pagamento de conta fixa não se repete.",
    "repeat-not-allowed-on-cofrinho-withdrawal": "Resgate não se repete.",
    "rate-limited": "Muitas tentativas. Espere um pouco e tente de novo.",
    "cofrinho-not-empty": "Esvazie o cofrinho antes de excluir.",
    "cofrinho-has-bill": "Uma conta fixa usa este cofrinho.",
    "category-has-entries": "Tem lançamentos: não dá para mover para Economia.",
    "cofrinho-stays": "Um cofrinho fica sempre em Economia.",
    "nested-subcategory": "Uma subcategoria não pode ter subcategorias.",
    "kind-locked": "Essa categoria não muda de tipo.",
    "category-has-bills": "Uma conta fixa usa esta categoria: ela não vira Diário.",
    "category-has-card-entries": "Tem compras no cartão nesta categoria: ela fica em Diário.",
    "color-taken": "Outra categoria deste tipo já usa essa cor.",
    "palette-full": "Limite de 24 categorias principais neste tipo. Crie como subcategoria ou exclua uma.",
  }),
);

/** soldi-api's validation messages worded per rule: a resgate moved off its category, a bill ended before its paid months. */
const FIELD_COPY = new Map(
  Object.entries({
    "a resgate stays in Resgate": "Resgate fica sempre na categoria Resgate.",
    "must keep the paid months": "Não dá para encerrar antes dos meses já pagos.",
  }),
);

/** The rule slug of a problem (`wrong-password`), for a screen that words it per field. */
export const problemType = (error: unknown) =>
  error instanceof ApiError ? error.type?.replace("urn:soldi:error:", "") : undefined;

/** The screen never shows the server's own text: a known rule gets its copy, anything else `fallback`. */
export const problemMessage = (error: unknown, fallback: string) => {
  if (!(error instanceof ApiError)) return fallback;
  const fieldCopy = error.errors.map((fieldError) => FIELD_COPY.get(fieldError.message)).find(Boolean);
  return fieldCopy ?? RULE_COPY.get(problemType(error) ?? "") ?? fallback;
};
