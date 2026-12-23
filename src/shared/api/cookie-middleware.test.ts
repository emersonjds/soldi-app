import * as SecureStore from "expo-secure-store";

import { cookieMiddleware, onSessionEnded, sessionCookieStore } from "./cookie-middleware";

jest.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockedStore = SecureStore as jest.Mocked<typeof SecureStore>;

const storeHolds = (stored: Record<string, string>) =>
  mockedStore.getItemAsync.mockImplementation(async (key) => stored[key] ?? null);

const ON_THIS_DEVICE_ONLY = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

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
    expect(mockedStore.setItemAsync).toHaveBeenCalledWith(
      "soldi-session-cookie",
      "__Host-soldi_session=abc123",
      ON_THIS_DEVICE_ONLY,
    );
  });

  it("saves the session and device pairs of a sign-in under their own keys", async () => {
    await sessionCookieStore.save(
      "__Host-soldi_session=abc; HttpOnly; Secure; Path=/; Max-Age=2592000, __Host-soldi_device=dev1; HttpOnly; Secure; Path=/; Max-Age=7776000",
    );
    expect(mockedStore.setItemAsync).toHaveBeenCalledWith(
      "soldi-session-cookie",
      "__Host-soldi_session=abc",
      ON_THIS_DEVICE_ONLY,
    );
    expect(mockedStore.setItemAsync).toHaveBeenCalledWith(
      "soldi-device-cookie",
      "__Host-soldi_device=dev1",
      ON_THIS_DEVICE_ONLY,
    );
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

describe("cookies stored by an earlier version", () => {
  /** A new process: the module state of the previous launch is gone, the keychain is not. */
  const launchWith = (keychain: Map<string, string>) => {
    jest.resetModules();
    const store = jest.mocked(jest.requireMock<typeof SecureStore>("expo-secure-store"));
    store.getItemAsync.mockImplementation(async (key) => keychain.get(key) ?? null);
    store.setItemAsync.mockImplementation(async (key, value) => void keychain.set(key, value));
    return { store, ...jest.requireActual<typeof import("./cookie-middleware")>("./cookie-middleware") };
  };
  const signedInKeychain = () =>
    new Map([
      ["soldi-session-cookie", "soldi_session=abc"],
      ["soldi-device-cookie", "soldi_device=dev1"],
    ]);

  it("are converted once to this device only, and keep the person signed in", async () => {
    const launched = launchWith(signedInKeychain());

    const first = await launched.cookieMiddleware.onRequest({ request: sentWith() });
    await launched.cookieMiddleware.onRequest({ request: sentWith() });

    expect(first.headers.get("Cookie")).toBe("soldi_session=abc; soldi_device=dev1");
    expect(launched.store.setItemAsync.mock.calls).toEqual([
      ["soldi-session-cookie", "soldi_session=abc", ON_THIS_DEVICE_ONLY],
      ["soldi-device-cookie", "soldi_device=dev1", ON_THIS_DEVICE_ONLY],
    ]);
  });

  it("keep the person signed in when the keychain refuses the conversion", async () => {
    const launched = launchWith(signedInKeychain());
    launched.store.setItemAsync.mockRejectedValue(new Error("keychain"));

    const request = await launched.cookieMiddleware.onRequest({ request: sentWith() });

    expect(request.headers.get("Cookie")).toBe("soldi_session=abc; soldi_device=dev1");
  });

  it("never overwrite a session saved while they are being converted", async () => {
    const keychain = signedInKeychain();
    const launched = launchWith(keychain);

    await Promise.all([launched.sessionCookieStore.read(), launched.sessionCookieStore.save("soldi_session=fresh")]);

    expect(keychain.get("soldi-session-cookie")).toBe("soldi_session=fresh");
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

    await cookieMiddleware.onResponse({ request: sentWith(), response, schemaPath: "/api/bills" });

    expect(mockedStore.setItemAsync).toHaveBeenCalledWith(
      "soldi-session-cookie",
      "__Host-soldi_session=new",
      ON_THIS_DEVICE_ONLY,
    );
  });

  it("stores both pairs when the response carries two Set-Cookie headers", async () => {
    const response = new Response(null, {
      headers: [
        ["set-cookie", "soldi_session=abc; HttpOnly; Path=/"],
        ["set-cookie", "soldi_device=dev1; HttpOnly; Path=/"],
      ],
    });

    await cookieMiddleware.onResponse({ request: sentWith(), response, schemaPath: "/api/bills" });

    expect(mockedStore.setItemAsync).toHaveBeenCalledWith(
      "soldi-session-cookie",
      "soldi_session=abc",
      ON_THIS_DEVICE_ONLY,
    );
    expect(mockedStore.setItemAsync).toHaveBeenCalledWith(
      "soldi-device-cookie",
      "soldi_device=dev1",
      ON_THIS_DEVICE_ONLY,
    );
  });

  it("clears the session cookie on a 401 to the session it sent, keeping the device pair", async () => {
    storeHolds({ "soldi-session-cookie": "soldi_session=abc", "soldi-device-cookie": "soldi_device=dev1" });

    await cookieMiddleware.onResponse({
      request: sentWith("soldi_session=abc; soldi_device=dev1"),
      response: new Response(null, { status: 401 }),
      schemaPath: "/api/bills",
    });

    expect(mockedStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
  });

  it("keeps a fresh session when a late 401 answers a request sent with the old one", async () => {
    storeHolds({ "soldi-session-cookie": "soldi_session=fresh" });

    await cookieMiddleware.onResponse({
      request: sentWith("soldi_session=old"),
      response: new Response(null, { status: 401 }),
      schemaPath: "/api/bills",
    });

    expect(mockedStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it.each([
    ["keeps", "/api/auth/sign-in", 0],
    ["ends", "/api/auth/sign-in-methods", 1],
    ["ends", "/api/bills", 1],
  ])("%s the stored session on a 401 from %s", async (_outcome, schemaPath, timesEnded) => {
    storeHolds({ "soldi-session-cookie": "soldi_session=abc" });
    const sessionEnded = jest.fn();
    onSessionEnded(sessionEnded);

    await cookieMiddleware.onResponse({
      request: sentWith("soldi_session=abc"),
      response: new Response(null, { status: 401 }),
      schemaPath,
    });

    expect(mockedStore.deleteItemAsync).toHaveBeenCalledTimes(timesEnded);
    expect(sessionEnded).toHaveBeenCalledTimes(timesEnded);
  });

  it("returns nothing from onResponse so openapi-fetch keeps the native response", async () => {
    const response = new Response(null, { headers: { "set-cookie": "__Host-soldi_session=new; Path=/" } });

    const result = await cookieMiddleware.onResponse({ request: sentWith(), response, schemaPath: "/api/bills" });

    expect(result).toBeUndefined();
  });
});
