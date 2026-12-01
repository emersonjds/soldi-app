import { ApiError, dataOrThrow } from "./client";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

describe("dataOrThrow", () => {
  it("returns the data of a successful response", () => {
    const response = new Response(null, { status: 200 });
    expect(dataOrThrow({ data: { ok: true }, response })).toEqual({ ok: true });
  });

  it("throws the problem detail, field errors and type of a failed response", () => {
    const response = new Response(null, { status: 422 });
    const errors = [{ field: "email", message: "invalid" }];

    const failure = () =>
      dataOrThrow({ error: { detail: "E-mail inválido", errors, type: "urn:soldi:error:invalid" }, response });

    expect(failure).toThrow(new ApiError(422, "E-mail inválido"));
    try {
      failure();
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status: 422, errors, type: "urn:soldi:error:invalid" });
    }
  });

  it("falls back to the status text and no field errors when the body has no problem", () => {
    const response = new Response(null, { status: 503, statusText: "Service Unavailable" });

    expect(() => dataOrThrow({ response })).toThrow("Service Unavailable");
    try {
      dataOrThrow({ response });
    } catch (error) {
      expect(error).toMatchObject({ status: 503, errors: [] });
    }
  });
});
