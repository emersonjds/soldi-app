import { render } from "@testing-library/react-native";

import { LogoMark } from "./logo-mark";

describe("LogoMark", () => {
  it("draws the five brand dots at the default size", async () => {
    const { toJSON } = await render(<LogoMark />);
    const tree = JSON.stringify(toJSON());
    expect(tree).toContain('"width":48');
    expect(tree.match(/"r":/g)).toHaveLength(5);
  });

  it("draws at the requested size", async () => {
    const { toJSON } = await render(<LogoMark size={64} />);
    expect(JSON.stringify(toJSON())).toContain('"width":64');
  });
});
