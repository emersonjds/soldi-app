import { cn } from "./utils";

describe("cn", () => {
  it("keeps a text color next to a type-scale size", () => {
    expect(cn("text-foreground", "text-label-md")).toBe("text-foreground text-label-md");
  });

  it("lets a later type-scale size replace an earlier one", () => {
    expect(cn("text-base", "text-body-md", "text-headline-sm")).toBe("text-headline-sm");
  });

  it("lets a later weight replace the default Inter weight", () => {
    expect(cn("font-normal", "font-semibold")).toBe("font-semibold");
  });
});
