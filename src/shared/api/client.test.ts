import * as SecureStore from "expo-secure-store";

import { ApiError, api, apiBaseUrl, dataOrThrow, okOrThrow } from "./client";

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

describe("okOrThrow", () => {
  it("accepts an empty success and throws an empty failure", () => {
    expect(okOrThrow({ response: new Response(null, { status: 204 }) })).toBeUndefined();
    expect(() => okOrThrow({ response: new Response(null, { status: 401, statusText: "Unauthorized" }) })).toThrow(
      new ApiError(401, "Unauthorized"),
    );
  });
});

describe("apiBaseUrl", () => {
  it("uses EXPO_PUBLIC_API_URL when it is set", () => {
    expect(apiBaseUrl("http://192.168.0.10:8080", false)).toBe("http://192.168.0.10:8080");
  });

  it("points a development build without the variable at the local API", () => {
    expect(apiBaseUrl(undefined, true)).toBe("http://localhost:8080");
  });

  it("points a release build without the variable at production", () => {
    expect(apiBaseUrl(undefined, false)).toBe("https://getsoldi.app");
  });
});

describe("api", () => {
  afterEach(() => jest.restoreAllMocks());

  // iOS's native cookie jar would add the same cookie to the stored one, joined by a comma the API rejects
  // with 401, which clears the stored session and sends a relaunch to Entrar instead of the lock screen.
  it("sends only the stored session and device cookies, never the native cookie jar's", async () => {
    const stored: Record<string, string> = {
      "soldi-session-cookie": "soldi_session=abc123",
      "soldi-device-cookie": "soldi_device=dev1",
    };
    jest.mocked(SecureStore.getItemAsync).mockImplementation(async (key) => stored[key] ?? null);
    const fetchSpy = jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));

    await api.GET("/api/auth/me");

    const [request] = fetchSpy.mock.calls[0];
    expect(request).toBeInstanceOf(Request);
    expect(request).toHaveProperty("credentials", "omit");
    expect((request as Request).headers.get("cookie")).toBe("soldi_session=abc123; soldi_device=dev1");
  });
});
