import { networkLabel } from "@/entities/bill/card-network";
import { dayIn, faturaCloses, faturaDue } from "@/entities/bill/fatura";
import type { BillOfMonth, Card } from "@/entities/bill/model";
import { addDays, addMonths, nearDay, nearMonth } from "@/shared/lib/date";
import { cents, fromCents } from "@/shared/lib/tier";

/** `next` is the total of the month after; `row` is the fatura in its month's bills, absent while it is empty. */
export type Fatura = { total: string; paid: string; next?: string; row?: BillOfMonth };

type Slot = { month: string; due: string; total?: string; fatura?: Fatura };

export type CardRow = {
  card: Card;
  bill: BillOfMonth;
  /** The day the leading money leaves the balance. */
  date: string;
  /** Absent when its read failed. */
  amount?: string;
  when: string;
  gathering?: string;
  until: string;
  notes: string[];
  incomplete: boolean;
  label: string;
};

/** The last closed fatura's month and the gathering one's. */
export const cardMonths = ({ closing_day, due_day }: Card, today: string) => {
  const gathering = faturaDue(today, closing_day, due_day).slice(0, 7);
  return [addMonths(gathering, -1), gathering];
};

const paymentDate = (row: BillOfMonth | undefined) => (row?.paid ? (row.payment_date ?? row.due_date) : undefined);

const isWaiting = ({ due, fatura }: Slot, today: string) => {
  if (!fatura) return due > today;
  if (fatura.row?.skipped) return false;
  const paid = paymentDate(fatura.row);
  return paid ? paid > today : cents(fatura.total) > 0;
};

const isPartPaid = ({ paid, total }: Fatura) => cents(paid) > 0 && cents(paid) < cents(total);

const movement = ({ due, total, fatura }: Slot, today: string, money: (amount: string) => string) => {
  const paid = paymentDate(fatura?.row);
  const date = paid ?? due;
  const leaves = paid ? fatura?.paid : total;
  let verb = "sai do saldo dia";
  if (paid) verb = paid > today ? "marcada para" : "saiu do saldo dia";
  const said = `${verb} ${nearDay(date, today)}`;
  const differs = leaves !== undefined && total !== undefined && cents(leaves) !== cents(total);
  const spoken = differs ? `${money(leaves)} ${said}` : said;
  return { date, leaves, said, spoken, text: `${spoken[0].toUpperCase()}${spoken.slice(1)}` };
};

const passedOn = ({ month, due, fatura }: Slot, opening: string, today: string, money: (amount: string) => string) => {
  if (!fatura) return [];
  const next = nearMonth(addMonths(month, 1), today);
  if (fatura.row?.skipped)
    return due < opening ? [] : [`Fatura de ${nearMonth(month, today)} fora do saldo · passou para ${next}`];
  return isPartPaid(fatura)
    ? [`${money(fromCents(cents(fatura.total) - cents(fatura.paid)))} foi para a fatura de ${next}`]
    : [];
};

const billOf = (card: Card, { due, total, fatura }: Slot): BillOfMonth =>
  fatura?.row ?? {
    bill_id: card.id,
    name: card.name,
    icon: "credit-card",
    color: "",
    amount: total ?? "0.00",
    due_date: due,
    paid: false,
    overdue: false,
    is_card: true,
    variable: false,
    adjusted: false,
    skipped: false,
  };

const earlierSlot = (row: BillOfMonth): Slot => ({
  month: row.due_date.slice(0, 7),
  due: row.due_date,
  total: row.amount,
  fatura: { total: row.amount, paid: row.amount, row },
});

type CardReads = {
  /** A month's fatura, or nothing when its request failed. */
  read: (month: string) => Fatura | undefined;
  /** Rows of months before the last closed fatura's, marked for a day after today. */
  earlier: BillOfMonth[];
  opening: string;
};

/** SOL-297 §3, §5. */
export const cardRow = (
  card: Card,
  { read, earlier, opening }: CardReads,
  today: string,
  money: (amount: string) => string,
): CardRow => {
  const slotOf = (month: string): Slot => {
    const fatura = read(month);
    return { month, due: dayIn(month, card.due_day), total: fatura?.total, fatura };
  };
  const [closed, open] = cardMonths(card, today).map(slotOf);
  const after = addMonths(open.month, 1);
  const gathering = open.fatura?.row?.skipped
    ? { month: after, due: dayIn(after, card.due_day), total: open.fatura.next }
    : open;
  const [firstWaiting, ...laterWaiting] = [...earlier.map(earlierSlot), closed]
    .filter((slot) => isWaiting(slot, today))
    .map((slot) => ({ slot, ...movement(slot, today, money) }))
    .sort((one, other) => one.date.localeCompare(other.date));
  const gathers = movement(gathering, today, money);
  const closedLeads = firstWaiting !== undefined;
  const { slot: leading, date, spoken, text } = firstWaiting ?? { slot: gathering, ...gathers };
  const left = !isWaiting(closed, today) && closed.fatura && paymentDate(closed.fatura.row);
  const gatheringDay = nearDay(gathers.date, today);
  const amountText = leading.total === undefined ? "valor indisponível" : money(leading.total);
  const gatheringText = gathers.leaves === undefined ? "valor indisponível" : money(gathers.leaves);
  const alreadyLeft =
    gathering.fatura?.row?.paid && gathers.date <= today
      ? `de ${nearMonth(gathering.month, today)} saiu dia ${gatheringDay}: ${gatheringText}`
      : undefined;
  const gatheringLine = alreadyLeft
    ? `Fatura ${alreadyLeft}`
    : `Juntando para ${gatheringDay}: ${gathers.leaves === undefined ? "—" : gatheringText}`;
  const gatheringSpoken = alreadyLeft ? `fatura ${alreadyLeft}` : `juntando ${gatheringText} para ${gatheringDay}`;
  const network = networkLabel(card.network);
  const spokenName = network ? `${card.name}, bandeira ${network}` : card.name;
  return {
    card,
    bill: billOf(card, leading),
    date,
    amount: leading.total,
    when: closedLeads ? `${text} · fatura fechada` : text,
    gathering: closedLeads ? gatheringLine : undefined,
    until: `Entram compras até ${nearDay(addDays(faturaCloses(open.month, card.closing_day, card.due_day), -1), today)}`,
    notes: [
      ...laterWaiting.map(
        ({ slot, said, leaves }) =>
          `Fatura de ${nearMonth(slot.month, today)} ${said}: ${leaves === undefined ? "—" : money(leaves)}`,
      ),
      ...(left && closed.fatura
        ? [`Fatura de ${nearMonth(closed.month, today)} saiu dia ${nearDay(left, today)}: ${money(closed.fatura.paid)}`]
        : []),
      ...passedOn(closed, opening, today, money),
      ...passedOn(open, opening, today, money),
    ],
    incomplete: [leading, gathering, ...laterWaiting.map(({ slot }) => slot)].some(({ total }) => total === undefined),
    label: `${spokenName}: ${amountText}, ${spoken}${closedLeads ? `, fatura fechada; ${gatheringSpoken}` : ""}. Abrir fatura`,
  };
};

export const byDateThenName = (one: CardRow, other: CardRow) =>
  one.date.localeCompare(other.date) || one.card.name.localeCompare(other.card.name, "pt-BR");
