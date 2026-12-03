import * as SecureStore from "expo-secure-store";

import { cookieMiddleware, sessionCookieStore } from "./cookie-middleware";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockedStore = SecureStore as jest.Mocked<typeof SecureStore>;

describe("sessionCookieStore", () => {
  afterEach(() => jest.clearAllMocks());

  it("saves only the name=value pair, dropping cookie attributes", async () => {
    await sessionCookieStore.save("__Host-soldi_session=abc123; Path=/; HttpOnly; Secure; SameSite=Lax");
    expect(mockedStore.setItemAsync).toHaveBeenCalledWith("soldi-session-cookie", "__Host-soldi_session=abc123");
  });

  it("clears the stored cookie", async () => {
    await sessionCookieStore.clear();
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
  });
});

describe("cookieMiddleware", () => {
  afterEach(() => jest.clearAllMocks());

  it("attaches the stored cookie as a request header", async () => {
    mockedStore.getItemAsync.mockResolvedValue("__Host-soldi_session=abc123");
    const request = new Request("https://example.com");

    const result = await cookieMiddleware.onRequest({ request });

    expect(result.headers.get("Cookie")).toBe("__Host-soldi_session=abc123");
  });

  it("does not set a Cookie header when nothing is stored", async () => {
    mockedStore.getItemAsync.mockResolvedValue(null);
    const request = new Request("https://example.com");

    const result = await cookieMiddleware.onRequest({ request });

    expect(result.headers.get("Cookie")).toBeNull();
  });

  it("stores a new session cookie from a successful response", async () => {
    const response = new Response(null, { headers: { "set-cookie": "__Host-soldi_session=new; Path=/" } });

    await cookieMiddleware.onResponse({ response });

    expect(mockedStore.setItemAsync).toHaveBeenCalledWith("soldi-session-cookie", "__Host-soldi_session=new");
  });

  it("clears the session cookie on a 401 response", async () => {
    const response = new Response(null, { status: 401 });

    await cookieMiddleware.onResponse({ response });

    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
  });

  it("returns nothing from onResponse so openapi-fetch keeps the native response", async () => {
    const response = new Response(null, { headers: { "set-cookie": "__Host-soldi_session=new; Path=/" } });

    const result = await cookieMiddleware.onResponse({ response });

    expect(result).toBeUndefined();
  });
});
