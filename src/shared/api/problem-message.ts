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
    quota: "A conta chegou ao limite de 50.000 lançamentos.",
    "series-shared-month": "Dois lançamentos da série caem no mesmo mês. Exclua um antes de mover a série.",
    "bill-already-paid": "Essa conta já foi paga neste mês.",
    "already-repeated": "Esse lançamento já se repete.",
    "repeat-not-allowed-on-bill-payment": "Pagamento de conta fixa não se repete.",
    "repeat-not-allowed-on-cofrinho-withdrawal": "Resgate não se repete.",
    "rate-limited": "Muitas tentativas. Espere um pouco e tente de novo.",
  }),
);

/** soldi-api's validation message when a PATCH moves a resgate off its category. */
const RESGATE_STAYS = "a resgate stays in Resgate";

/** The rule slug of a problem (`wrong-password`), for a screen that words it per field. */
export const problemType = (error: unknown) =>
  error instanceof ApiError ? error.type?.replace("urn:soldi:error:", "") : undefined;

/** The screen never shows the server's own text: a known rule gets its copy, anything else `fallback`. */
export const problemMessage = (error: unknown, fallback: string) => {
  if (!(error instanceof ApiError)) return fallback;
  if (error.errors.some((fieldError) => fieldError.message === RESGATE_STAYS))
    return "Resgate fica sempre na categoria Resgate.";
  return RULE_COPY.get(problemType(error) ?? "") ?? fallback;
};
