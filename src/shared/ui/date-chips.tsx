import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform } from "react-native";

import { calendarDay, dayMonth, previousDay, todayISO } from "@/shared/lib/date";
import { cn } from "@/shared/lib/utils";

import { Text } from "./text";
import { ToggleGroup, ToggleGroupItem } from "./toggle-group";

const dateChip = (selected: boolean) => cn("h-11 grow rounded-full px-3", selected ? "bg-brand" : "bg-muted");
const dateChipText = (selected: boolean) =>
  cn("text-sm leading-5 font-semibold", selected ? "text-brand-foreground" : "text-muted-foreground");

type DateChipsProps = {
  date: string;
  onChange: (date: string) => void;
  /** Days ahead only: `from` is Hoje, no Ontem, the picker bounded to `from`…`to`. */
  range?: { from: string; to: string };
  min?: string;
  max?: string;
};

const noonOf = (date: string) => new Date(`${date}T12:00:00`);

/** Hoje / Ontem / a picked day (`YYYY-MM-DD`); the native picker inline on iOS, as a dialog on Android. */
export const DateChips = ({ date, onChange, range, min = range?.from, max = range?.to }: DateChipsProps) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const today = range?.from ?? todayISO();
  const bounds = { minimumDate: min ? noonOf(min) : undefined, maximumDate: max ? noonOf(max) : undefined };
  const yesterday = previousDay(today);
  const dateChoice = date === today ? "today" : date === yesterday ? "yesterday" : "pick";

  const changeDate = (choice: string | undefined) => {
    if (choice === "today") onChange(today);
    if (choice === "yesterday") onChange(yesterday);
  };

  const pickDate = (event: DateTimePickerEvent, picked?: Date) => {
    setPickerOpen(false);
    if (event.type === "set" && picked) onChange(calendarDay(picked));
  };

  const openPicker = () => {
    const value = noonOf(date);
    if (Platform.OS === "android") DateTimePickerAndroid.open({ value, mode: "date", onChange: pickDate, ...bounds });
    else setPickerOpen(true);
  };

  return (
    <>
      <ToggleGroup
        type="single"
        value={dateChoice}
        onValueChange={changeDate}
        accessibilityLabel="Data"
        className="flex-row gap-2"
      >
        <ToggleGroupItem value="today" className={dateChip(dateChoice === "today")}>
          <Text numberOfLines={1} className={dateChipText(dateChoice === "today")}>
            Hoje
          </Text>
        </ToggleGroupItem>
        {range ? null : (
          <ToggleGroupItem
            value="yesterday"
            disabled={min !== undefined && yesterday < min}
            className={dateChip(dateChoice === "yesterday")}
          >
            <Text numberOfLines={1} className={dateChipText(dateChoice === "yesterday")}>
              Ontem
            </Text>
          </ToggleGroupItem>
        )}
        <ToggleGroupItem value="pick" className={dateChip(dateChoice === "pick")} onPress={openPicker}>
          <Text numberOfLines={1} className={dateChipText(dateChoice === "pick")}>
            {dateChoice === "pick" ? dayMonth(date) : "Escolher data"}
          </Text>
        </ToggleGroupItem>
      </ToggleGroup>
      {pickerOpen ? (
        <DateTimePicker display="inline" mode="date" value={noonOf(date)} onChange={pickDate} {...bounds} />
      ) : null}
    </>
  );
};
