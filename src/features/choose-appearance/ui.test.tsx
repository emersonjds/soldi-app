import { render, screen, userEvent } from "@testing-library/react-native";

import { useAppearanceStore } from "@/entities/appearance/model";

import { ChooseAppearance } from "./ui";

jest.mock("expo-secure-store", () => ({ getItem: jest.fn(), setItem: jest.fn() }));

const AUTOMATIC = "Automático, Segue o seu aparelho";
const OPTIONS = ["Claro", "Escuro", AUTOMATIC];

const expectOnlyChecked = (checkedName: string) => {
  for (const name of OPTIONS) {
    const radio = screen.getByRole("radio", { name });
    if (name === checkedName) expect(radio).toBeChecked();
    else expect(radio).not.toBeChecked();
  }
};

beforeEach(() => useAppearanceStore.setState({ choice: "light" }));

describe("ChooseAppearance", () => {
  it("lists the three options in one radio group, with a hint only under Automático", async () => {
    await render(<ChooseAppearance />);

    expect(screen.getByLabelText("Aparência")).toHaveProp("accessibilityRole", "radiogroup");
    expect(screen.getAllByRole("radio").map((radio) => radio.props.accessibilityLabel)).toEqual(OPTIONS);
    expect(screen.getByText("Segue o seu aparelho")).toBeOnTheScreen();
    expectOnlyChecked("Claro");
  });

  it.each([
    ["Escuro", "dark"],
    [AUTOMATIC, "auto"],
  ])("applies %s on the tap, with nothing to save", async (name, choice) => {
    await render(<ChooseAppearance />);

    await userEvent.setup().press(screen.getByRole("radio", { name }));

    expect(useAppearanceStore.getState().choice).toBe(choice);
    expectOnlyChecked(name);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  it("keeps the current choice when it is tapped again", async () => {
    useAppearanceStore.setState({ choice: "dark" });
    await render(<ChooseAppearance />);

    await userEvent.setup().press(screen.getByRole("radio", { name: "Escuro" }));

    expect(useAppearanceStore.getState().choice).toBe("dark");
    expectOnlyChecked("Escuro");
  });

  it("makes each whole row, at least 56 px high, the target", async () => {
    await render(<ChooseAppearance />);

    for (const radio of screen.getAllByRole("radio")) {
      expect(radio).toHaveProp("className", expect.stringContaining("min-h-14"));
    }
  });
});
