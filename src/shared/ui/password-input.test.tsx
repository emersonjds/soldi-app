import { render, screen, userEvent } from "@testing-library/react-native";

import { PasswordInput } from "./password-input";

describe("PasswordInput", () => {
  it("hides the password until the eye button shows it, then hides it again", async () => {
    await render(<PasswordInput accessibilityLabel="Senha atual" value="secret" autoComplete="current-password" />);
    const user = userEvent.setup();
    const field = screen.getByLabelText("Senha atual");

    expect(field).toHaveProp("secureTextEntry", true);
    expect(field).toHaveProp("autoComplete", "current-password");
    expect(field).toHaveProp("autoCapitalize", "none");

    await user.press(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(field).toHaveProp("secureTextEntry", false);

    await user.press(screen.getByRole("button", { name: "Ocultar senha" }));
    expect(field).toHaveProp("secureTextEntry", true);
  });
});
