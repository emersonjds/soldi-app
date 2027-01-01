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
  const paid = paymentDate(fatura.row);
  return cents(fatura.total) > 0 && !fatura.row?.skipped && !(paid && paid <= today);
};

const isPartPaid = ({ paid, total }: Fatura) => cents(paid) > 0 && cents(paid) < cents(total);

const movement = ({ due, fatura }: Slot, today: string, money: (amount: string) => string) => {
  const paid = paymentDate(fatura?.row);
  const date = paid ?? due;
  let verb = "sai do saldo dia";
  if (paid) verb = paid > today ? "marcada para" : "saiu do saldo dia";
  if (fatura && paid && paid <= today && isPartPaid(fatura)) verb = `${money(fatura.paid)} ${verb}`;
  const spoken = `${verb} ${nearDay(date, today)}`;
  return { date, spoken, text: `${spoken[0].toUpperCase()}${spoken.slice(1)}` };
};

const passedOn = ({ month, fatura }: Slot, today: string, money: (amount: string) => string) => {
  if (!fatura) return [];
  const next = nearMonth(addMonths(month, 1), today);
  if (fatura.row?.skipped) return [`Fatura de ${nearMonth(month, today)} fora do saldo · passou para ${next}`];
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

/** SOL-297 §3, §5: `read` gives a month's fatura, or nothing when its request failed. */
export const cardRow = (
  card: Card,
  read: (month: string) => Fatura | undefined,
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
  const closedLeads = isWaiting(closed, today);
  const leading = closedLeads ? closed : gathering;
  const { date, spoken, text } = movement(leading, today, money);
  const left = !closedLeads && closed.fatura && paymentDate(closed.fatura.row);
  const gatheringDay = nearDay(gathering.due, today);
  const amountText = leading.total === undefined ? "valor indisponível" : money(leading.total);
  const gatheringText = gathering.total === undefined ? "valor indisponível" : money(gathering.total);
  return {
    card,
    bill: billOf(card, leading),
    date,
    amount: leading.total,
    when: closedLeads ? `${text} · fatura fechada` : text,
    gathering: closedLeads
      ? `Juntando para ${gatheringDay}: ${gathering.total === undefined ? "—" : gatheringText}`
      : undefined,
    until: `Entram compras até ${nearDay(addDays(faturaCloses(open.month, card.closing_day, card.due_day), -1), today)}`,
    notes: [
      ...(left && closed.fatura
        ? [`Fatura de ${nearMonth(closed.month, today)} saiu dia ${nearDay(left, today)}: ${money(closed.fatura.paid)}`]
        : []),
      ...passedOn(closed, today, money),
      ...passedOn(open, today, money),
    ],
    incomplete: leading.total === undefined || gathering.total === undefined,
    label: `${card.name}: ${amountText}, ${spoken}${closedLeads ? `, fatura fechada; juntando ${gatheringText} para ${gatheringDay}` : ""}. Abrir fatura`,
  };
};

export const byDateThenName = (one: CardRow, other: CardRow) =>
  one.date.localeCompare(other.date) || one.card.name.localeCompare(other.card.name, "pt-BR");
