import { mockResponse } from "./mock";

describe("mockResponse", () => {
  it("resolves to the same object it was given", async () => {
    const fixture = { saved_total: "1842.10" };

    await expect(mockResponse(fixture)).resolves.toBe(fixture);
  });
});
