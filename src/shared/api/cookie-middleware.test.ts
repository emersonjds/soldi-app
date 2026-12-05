import * as SecureStore from "expo-secure-store";

import { cookieMiddleware, sessionCookieStore } from "./cookie-middleware";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockedStore = SecureStore as jest.Mocked<typeof SecureStore>;

const storeHolds = (stored: Record<string, string>) =>
  mockedStore.getItemAsync.mockImplementation(async (key) => stored[key] ?? null);

const sentWith = (cookie?: string) => new Request("https://example.com", cookie ? { headers: { Cookie: cookie } } : {});

describe("sessionCookieStore", () => {
  afterEach(() => jest.clearAllMocks());

  it("forgets the session and the trusted device once the account is gone", async () => {
    await sessionCookieStore.forget();
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-device-cookie");
  });

  it("saves only the name=value pair, dropping cookie attributes", async () => {
    await sessionCookieStore.save("__Host-soldi_session=abc123; Path=/; HttpOnly; Secure; SameSite=Lax");
    expect(mockedStore.setItemAsync).toHaveBeenCalledWith("soldi-session-cookie", "__Host-soldi_session=abc123");
  });

  it("saves the session and device pairs of a sign-in under their own keys", async () => {
    await sessionCookieStore.save(
      "__Host-soldi_session=abc; HttpOnly; Secure; Path=/; Max-Age=2592000, __Host-soldi_device=dev1; HttpOnly; Secure; Path=/; Max-Age=7776000",
    );
    expect(mockedStore.setItemAsync).toHaveBeenCalledWith("soldi-session-cookie", "__Host-soldi_session=abc");
    expect(mockedStore.setItemAsync).toHaveBeenCalledWith("soldi-device-cookie", "__Host-soldi_device=dev1");
  });

  it("deletes the stored session when the API expires it instead of storing an empty pair", async () => {
    await sessionCookieStore.save("__Host-soldi_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0");
    expect(mockedStore.setItemAsync).not.toHaveBeenCalled();
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
  });

  it("clears only the session cookie, keeping the trusted-device marker", async () => {
    await sessionCookieStore.clear();
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(mockedStore.deleteItemAsync).not.toHaveBeenCalledWith("soldi-device-cookie");
  });
});

describe("cookieMiddleware", () => {
  afterEach(() => jest.clearAllMocks());

  it("sends the stored session and device pairs in one Cookie header", async () => {
    storeHolds({ "soldi-session-cookie": "soldi_session=abc", "soldi-device-cookie": "soldi_device=dev1" });

    const result = await cookieMiddleware.onRequest({ request: sentWith() });

    expect(result.headers.get("Cookie")).toBe("soldi_session=abc; soldi_device=dev1");
  });

  it("sends the device pair alone after sign-out", async () => {
    storeHolds({ "soldi-device-cookie": "soldi_device=dev1" });

    const result = await cookieMiddleware.onRequest({ request: sentWith() });

    expect(result.headers.get("Cookie")).toBe("soldi_device=dev1");
  });

  it("does not set a Cookie header when nothing is stored", async () => {
    storeHolds({});

    const result = await cookieMiddleware.onRequest({ request: sentWith() });

    expect(result.headers.get("Cookie")).toBeNull();
  });

  it("stores a new session cookie from a successful response", async () => {
    const response = new Response(null, { headers: { "set-cookie": "__Host-soldi_session=new; Path=/" } });

    await cookieMiddleware.onResponse({ request: sentWith(), response });

    expect(mockedStore.setItemAsync).toHaveBeenCalledWith("soldi-session-cookie", "__Host-soldi_session=new");
  });

  it("stores both pairs when the response carries two Set-Cookie headers", async () => {
    const response = new Response(null, {
      headers: [
        ["set-cookie", "soldi_session=abc; HttpOnly; Path=/"],
        ["set-cookie", "soldi_device=dev1; HttpOnly; Path=/"],
      ],
    });

    await cookieMiddleware.onResponse({ request: sentWith(), response });

    expect(mockedStore.setItemAsync).toHaveBeenCalledWith("soldi-session-cookie", "soldi_session=abc");
    expect(mockedStore.setItemAsync).toHaveBeenCalledWith("soldi-device-cookie", "soldi_device=dev1");
  });

  it("clears the session cookie on a 401 to the session it sent, keeping the device pair", async () => {
    storeHolds({ "soldi-session-cookie": "soldi_session=abc", "soldi-device-cookie": "soldi_device=dev1" });

    await cookieMiddleware.onResponse({
      request: sentWith("soldi_session=abc; soldi_device=dev1"),
      response: new Response(null, { status: 401 }),
    });

    expect(mockedStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
  });

  it("keeps a fresh session when a late 401 answers a request sent with the old one", async () => {
    storeHolds({ "soldi-session-cookie": "soldi_session=fresh" });

    await cookieMiddleware.onResponse({
      request: sentWith("soldi_session=old"),
      response: new Response(null, { status: 401 }),
    });

    expect(mockedStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it("returns nothing from onResponse so openapi-fetch keeps the native response", async () => {
    const response = new Response(null, { headers: { "set-cookie": "__Host-soldi_session=new; Path=/" } });

    const result = await cookieMiddleware.onResponse({ request: sentWith(), response });

    expect(result).toBeUndefined();
  });
});
