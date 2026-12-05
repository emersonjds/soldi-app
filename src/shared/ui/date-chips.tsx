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

const dateChip = (selected: boolean) => cn("h-11 flex-1 rounded-full px-3", selected ? "bg-brand" : "bg-muted");
const dateChipText = (selected: boolean) =>
  cn("text-sm leading-5 font-semibold", selected ? "text-brand-foreground" : "text-muted-foreground");

/** Hoje / Ontem / a picked day (`YYYY-MM-DD`); the native picker inline on iOS, as a dialog on Android. */
export const DateChips = ({ date, onChange }: { date: string; onChange: (date: string) => void }) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const today = todayISO();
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
    const value = new Date(`${date}T12:00:00`);
    if (Platform.OS === "android") DateTimePickerAndroid.open({ value, mode: "date", onChange: pickDate });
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
        <ToggleGroupItem value="yesterday" className={dateChip(dateChoice === "yesterday")}>
          <Text numberOfLines={1} className={dateChipText(dateChoice === "yesterday")}>
            Ontem
          </Text>
        </ToggleGroupItem>
        <ToggleGroupItem value="pick" className={dateChip(dateChoice === "pick")} onPress={openPicker}>
          <Text numberOfLines={1} className={dateChipText(dateChoice === "pick")}>
            {dateChoice === "pick" ? dayMonth(date) : "Escolher data"}
          </Text>
        </ToggleGroupItem>
      </ToggleGroup>
      {pickerOpen ? (
        <DateTimePicker display="inline" mode="date" value={new Date(`${date}T12:00:00`)} onChange={pickDate} />
      ) : null}
    </>
  );
};
