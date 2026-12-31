import { render, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, Platform } from "react-native";

import { ApiError } from "@/shared/api/client";

import type { BillOfMonth } from "./model";
import { askMonth, MonthQuestion, PaidMonthNote, paymentRefusal } from "./month-question";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const DECEMBER = "2026-12-28";
const january: BillOfMonth = {
  bill_id: "bill-gas",
  name: "Gás",
  icon: "flame",
  color: "cat-3",
  amount: "95.00",
  due_date: "2027-01-28",
  paid: false,
  overdue: false,
  lands_on: null,
  is_card: false,
  variable: false,
  adjusted: false,
  skipped: false,
};
const november: BillOfMonth = { ...january, due_date: "2026-11-28" };

describe("askMonth", () => {
  it("asks nothing inside the bill's own month or when the other month does not owe it", () => {
    expect(askMonth({ mode: "pay", dueDate: DECEMBER, date: "2026-12-30", other: undefined })).toBeNull();
    expect(askMonth({ mode: "pay", dueDate: DECEMBER, date: "2027-01-04", other: undefined })).toBeNull();
    expect(askMonth({ mode: "edit", dueDate: DECEMBER, date: "2026-12-01", other: november })).toBeNull();
  });

  it("asks in Pagar only for a later month, with the row's month preselected even when the other is nearer", () => {
    expect(askMonth({ mode: "pay", dueDate: DECEMBER, date: "2026-11-27", other: november })).toBeNull();
    expect(askMonth({ mode: "pay", dueDate: DECEMBER, date: "2027-01-27", other: january })).toEqual({
      options: [
        { month: "2026-12", label: "dezembro", settled: undefined },
        { month: "2027-01", label: "janeiro", settled: undefined },
      ],
      month: "2026-12",
    });
  });

  it.each([
    ["2027-01-04", january, "2026-12"],
    ["2027-01-27", january, "2027-01"],
    ["2026-11-27", november, "2026-11"],
    ["2026-11-13", { ...november, due_date: "2026-11-01" }, "2026-11"],
  ])("preselects in Editar the month due nearest %s", (date, other, month) => {
    expect(askMonth({ mode: "edit", dueDate: DECEMBER, date, other })?.month).toBe(month);
  });

  it("keeps the stored month on a tie in Editar and lists the earlier month first", () => {
    const question = askMonth({
      mode: "edit",
      dueDate: "2026-12-10",
      date: "2026-11-25",
      other: { ...november, due_date: "2026-11-10" },
    });
    expect(question?.month).toBe("2026-12");
    expect(question?.options.map(({ month }) => month)).toEqual(["2026-11", "2026-12"]);
  });

  it("follows the chosen month until it leaves the options or is settled", () => {
    const pay = { mode: "pay", dueDate: DECEMBER, date: "2027-01-04", chosen: "2027-01" } as const;
    expect(askMonth({ ...pay, other: january })?.month).toBe("2027-01");
    expect(askMonth({ ...pay, chosen: "2027-03", other: january })?.month).toBe("2026-12");
    expect(askMonth({ ...pay, other: { ...january, paid: true } })?.month).toBe("2026-12");
  });

  it("never preselects a paid, scheduled or skipped month, and paid wins over skipped", () => {
    const settled = (row: Partial<BillOfMonth>) =>
      askMonth({ mode: "edit", dueDate: DECEMBER, date: "2027-01-27", other: { ...january, ...row } });
    expect(settled({ skipped: true })).toMatchObject({ month: "2026-12", options: [{}, { settled: "fora do saldo" }] });
    expect(settled({ paid: true, skipped: true })?.options[1].settled).toBe("já paga");
    expect(settled({ paid: true, payment_date: "2099-01-04" })).toMatchObject({
      month: "2026-12",
      options: [{}, { settled: "já marcada" }],
    });
  });

  it("names the year of a month a year or more away", () => {
    const far = askMonth({
      mode: "pay",
      dueDate: DECEMBER,
      date: "2027-12-04",
      other: { ...january, due_date: "2027-12-28" },
    });
    expect(far?.options.map(({ label }) => label)).toEqual(["dezembro", "dezembro de 2027"]);
  });
});

describe("PaidMonthNote", () => {
  it("keeps one polite live region mounted and speaks only when the months differ", async () => {
    const note = (month?: string) => <PaidMonthNote kind="conta" month={month} date="2027-01-04" />;
    const { rerender } = await render(note());
    const region = screen.getByTestId("paid-month-note");
    expect(region).toHaveProp("accessibilityLiveRegion", "polite");
    expect(region).toBeEmptyElement();

    await rerender(note("2027-01"));
    expect(region).toBeEmptyElement();

    await rerender(note("2026-12"));
    expect(screen.getByTestId("paid-month-note")).toHaveTextContent(
      "Paga a conta de dezembro. O dinheiro sai em 04/01/2027.",
    );
  });
});

describe("PaidMonthNote to a screen reader", () => {
  const SETTLES_JANUARY = "Paga a conta de janeiro. O dinheiro sai em 04/01/2027.";
  const SETTLES_DECEMBER = "Paga a conta de dezembro. O dinheiro sai em 04/01/2027.";
  const note = (month?: string) => <PaidMonthNote kind="conta" month={month} date="2027-01-04" />;

  afterEach(() => jest.restoreAllMocks());

  it.each([
    ["ios", [SETTLES_DECEMBER, SETTLES_JANUARY]],
    // Its live region already speaks the shown sentence.
    ["android", [SETTLES_JANUARY]],
  ] as const)("on %s hears each month once, the date's own too, which stays off the screen", async (os, heard) => {
    jest.replaceProperty(Platform, "OS", os);
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    const { rerender } = await render(note());
    expect(announce).not.toHaveBeenCalled();

    await rerender(note("2026-12"));
    await rerender(note("2027-01"));

    expect(screen.queryByText(SETTLES_JANUARY)).not.toBeOnTheScreen();
    expect(announce.mock.calls).toEqual(heard.map((sentence) => [sentence]));
  });
});

describe("MonthQuestion", () => {
  const options = [
    { month: "2026-12", label: "dezembro" },
    { month: "2027-01", label: "janeiro" },
    { month: "2027-02", label: "fevereiro", settled: "já paga" as const },
  ];

  it("asks in one labelled group, one month checked, and tells the choice", async () => {
    const onChoose = jest.fn();
    await render(<MonthQuestion kind="conta" options={options} chosen="2026-12" onChoose={onChoose} />);
    const user = userEvent.setup();

    expect(screen.getByLabelText("Esta conta é de qual mês?")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "dezembro" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "janeiro" })).not.toBeChecked();
    await user.press(screen.getByRole("radio", { name: "dezembro" }));
    expect(onChoose).not.toHaveBeenCalled();
    await user.press(screen.getByRole("radio", { name: "janeiro" }));
    expect(onChoose).toHaveBeenCalledWith("2027-01");
  });

  it("disables a settled month with its reason, and words a fatura", async () => {
    const onChoose = jest.fn();
    await render(<MonthQuestion kind="fatura" options={options} chosen="2026-12" onChoose={onChoose} />);

    expect(screen.getByLabelText("Esta fatura é de qual mês?")).toBeOnTheScreen();
    const settled = screen.getByRole("radio", { name: "fevereiro · já paga" });
    expect(settled).toBeDisabled();
    await userEvent.setup().press(settled);
    expect(onChoose).not.toHaveBeenCalled();
  });
});

describe("paymentRefusal", () => {
  const refusal = (slug: string) => new ApiError(422, "server words", [], `urn:soldi:error:${slug}`, "server words");
  const context = { kind: "conta", month: "janeiro", openingDate: "2026-12-01" } as const;

  it.each([
    ["bill-already-paid", "A conta de janeiro já está paga."],
    ["bill-ended", "Esta conta termina antes de janeiro."],
    ["before-opening-date", "Escolha uma data a partir de 01/12/2026."],
  ])("words %s with the month or the date", (slug, copy) => {
    expect(paymentRefusal(refusal(slug), context)).toBe(copy);
  });

  it("leaves anything else to the caller", () => {
    expect(paymentRefusal(refusal("quota"), context)).toBeUndefined();
    expect(paymentRefusal(new TypeError("Network request failed"), context)).toBeUndefined();
    expect(paymentRefusal(refusal("before-opening-date"), { ...context, openingDate: undefined })).toBeUndefined();
  });
});
