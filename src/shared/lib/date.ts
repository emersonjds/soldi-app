const pad = (value: number) => String(value).padStart(2, "0");

/** Today on the São Paulo calendar as `YYYY-MM-DD` (D13), whatever the device's zone. */
export const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

/** The device-local calendar day of `date` as `YYYY-MM-DD`, e.g. the day a date picker returned. */
export const calendarDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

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

/** `2026-11` → `novembro`. */
export const monthName = (month: string) => MONTH_NAMES[Number(month.slice(5, 7)) - 1];

/** `2026-11` → `nov 2026`. */
export const monthShort = (month: string) => `${monthName(month).slice(0, 3)} ${month.slice(0, 4)}`;

/** `2026-11-02` → `02/11`. */
export const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** `2027-01-04` → `04/01/2027`. */
export const slashDate = (date: string) => `${dayMonth(date)}/${date.slice(0, 4)}`;

/** `2027-01-04` seen from `2027-01` → `04/01`; from `2026-12` → `04/01/2027`; ported from web. */
export const dayMonthSeen = (date: string, viewing: string) =>
  date.slice(0, 4) === viewing.slice(0, 4) ? dayMonth(date) : slashDate(date);

/** No other month of its name sits between the two, so the year can stay out; ported from web. */
const isNear = (date: string, from: string) =>
  addMonths(from, -12) < date.slice(0, 7) && date.slice(0, 7) < addMonths(from, 12);

/** `2027-01` from `2026-12` → `janeiro`; `2027-12` → `dezembro de 2027`. */
export const nearMonth = (month: string, from: string) => (isNear(month, from) ? monthName(month) : monthLong(month));

/** `2027-01-04` from `2026-12` → `04/01`; `2027-12-04` → `04/12/2027`. */
export const nearDay = (date: string, from: string) => (isNear(date, from) ? dayMonth(date) : slashDate(date));

/** The latest date the API takes for an entry. */
export const LAST_DATE = "2100-12-31";

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** `2026-11-07` seen from `2026-11-10` → `sáb, 7 nov`; the last two days read `Hoje`/`Ontem`. */
export const dayLabel = (date: string, today: string) => {
  const day = `${Number(date.slice(8, 10))} ${monthName(date).slice(0, 3)}`;
  if (date === today) return `Hoje, ${day}`;
  if (date === previousDay(today)) return `Ontem, ${day}`;
  return `${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]}, ${day}`;
};

/** `2026-11` plus 2 → `2027-01`; ported from web/src/shared/lib/date.ts. */
export const addMonths = (month: string, count: number) => {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + count;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
};

/** `2026-12-30` plus 3 → `2027-01-02`. */
export const addDays = (date: string, count: number) => {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + count);
  return day.toISOString().slice(0, 10);
};

/** `2026-12-01` → `2026-11-30`; noon keeps a DST shift from changing the day. */
export const previousDay = (date: string) => {
  const noon = new Date(`${date}T12:00:00`);
  noon.setDate(noon.getDate() - 1);
  return calendarDay(noon);
};

/** `2027-02` → `28`. */
export const lastDay = (month: string) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();

/** The `count - 1` monthly dates after `date`, a day past a month's end on its last day; ported from web. */
export const repeatDates = (date: string, count: number) =>
  Array.from({ length: count - 1 }, (_, index) => {
    const month = addMonths(date.slice(0, 7), index + 1);
    return `${month}-${pad(Math.min(Number(date.slice(8, 10)), lastDay(month)))}`;
  });
