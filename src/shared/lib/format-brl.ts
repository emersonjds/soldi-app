const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

/**
 * Formats a decimal amount string from the API (never a parsed float used
 * for arithmetic) into a pt-BR currency display string.
 */
export const formatBRL = (amount: string): string => currencyFormatter.format(Number(amount) || 0);
