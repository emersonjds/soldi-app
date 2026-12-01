const pad = (value: number) => String(value).padStart(2, "0");

/** Today in the device's zone as `YYYY-MM-DD`; ported from web/src/shared/lib/date.ts (D13). */
export const todayISO = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** `2026-11` → `novembro de 2026`. */
export const monthLong = (month: string) => `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} de ${month.slice(0, 4)}`;

/** `2026-11-02` → `02/11`. */
export const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** `2026-11` plus 2 → `2027-01`; ported from web/src/shared/lib/date.ts. */
export const addMonths = (month: string, count: number) => {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + count;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
};

/** `2026-12-01` → `2026-11-30`; noon keeps a DST shift from changing the day. */
export const previousDay = (date: string) => {
  const noon = new Date(`${date}T12:00:00`);
  noon.setDate(noon.getDate() - 1);
  return todayISO(noon);
};
