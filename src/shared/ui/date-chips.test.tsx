import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { render, screen, userEvent } from "@testing-library/react-native";
import { Platform } from "react-native";

import { todayISO } from "@/shared/lib/date";

import { DateChips } from "./date-chips";

jest.mock("@react-native-community/datetimepicker", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const PickerMock = (props: object) => <View testID="picker" {...props} />;
  return { __esModule: true, default: PickerMock, DateTimePickerAndroid: { open: jest.fn() } };
});

const chipOf = (label: string) => {
  let node = screen.getByText(label).parent;
  while (node && !String(node.props.className ?? "").includes("rounded-full")) node = node.parent;
  return node;
};

describe("DateChips", () => {
  it("sizes each chip from its label, so Escolher data fits on a 375pt sheet", async () => {
    await render(<DateChips date={todayISO()} onChange={jest.fn()} />);

    for (const label of ["Hoje", "Ontem", "Escolher data"]) {
      const chip = chipOf(label);
      expect(chip).toHaveProp("className", expect.stringContaining("grow"));
      expect(chip).toHaveProp("className", expect.not.stringContaining("flex-1"));
    }
  });

  describe("between min and max", () => {
    const bounds = { minimumDate: new Date("2026-12-01T12:00:00"), maximumDate: new Date("2100-12-31T12:00:00") };
    const renderBounded = async () => {
      await render(<DateChips date={todayISO()} onChange={jest.fn()} min="2026-12-01" max="2100-12-31" />);
      await userEvent.setup().press(screen.getByText("Escolher data"));
    };
    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    it("bounds the picker and keeps Ontem", async () => {
      jest.useFakeTimers({ now: new Date(2026, 11, 30, 12) });
      await renderBounded();

      expect(screen.getByRole("radio", { name: "Ontem" })).toBeEnabled();
      expect(screen.getByTestId("picker")).toHaveProp("minimumDate", bounds.minimumDate);
      expect(screen.getByTestId("picker")).toHaveProp("maximumDate", bounds.maximumDate);
    });

    it("bounds the Android dialog", async () => {
      jest.replaceProperty(Platform, "OS", "android");
      await renderBounded();

      expect(DateTimePickerAndroid.open).toHaveBeenCalledWith(expect.objectContaining(bounds));
    });

    it("disables Ontem before min", async () => {
      jest.useFakeTimers({ now: new Date(2026, 11, 1, 12) });
      await renderBounded();

      expect(screen.getByRole("radio", { name: "Ontem" })).toBeDisabled();
    });
  });
});
