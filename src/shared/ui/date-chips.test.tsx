import { render, screen } from "@testing-library/react-native";

import { todayISO } from "@/shared/lib/date";

import { DateChips } from "./date-chips";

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
});
