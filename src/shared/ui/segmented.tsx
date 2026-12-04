import * as Haptics from "expo-haptics";
import { type ColorTokens, Text, ToggleGroup } from "tamagui";

type SegmentedProps<Value extends string> = {
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
};

/** 2–4 option pill switch; the selected option is filled in brand. */
export const Segmented = <Value extends string>({ options, value, onChange }: SegmentedProps<Value>) => (
  <ToggleGroup
    type="single"
    value={value}
    onValueChange={(next: string) => {
      void Haptics.selectionAsync().catch(() => undefined);
      // ponytail: ToggleGroup reports a plain string; it is always one of `options`.
      onChange(next as Value);
    }}
    disableDeactivation
    rounded="full"
    bg={"muted" as ColorTokens}
    p={4}
    gap={4}
  >
    {options.map((option) => {
      const selected = option.value === value;
      return (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          flex={1}
          h={36}
          rounded="full"
          borderWidth={0}
          bg={(selected ? "brand" : "transparent") as ColorTokens}
        >
          <Text
            fontSize={14}
            lineHeight={20}
            fontWeight="600"
            color={(selected ? "brandForeground" : "foreground") as ColorTokens}
          >
            {option.label}
          </Text>
        </ToggleGroup.Item>
      );
    })}
  </ToggleGroup>
);
