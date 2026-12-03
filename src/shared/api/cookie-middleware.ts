import * as SecureStore from "expo-secure-store";

const SESSION_COOKIE_KEY = "soldi-session-cookie";

/**
 * React Native's fetch does not manage cookies like a browser: no automatic
 * Set-Cookie capture, no automatic Cookie header on the next request. The
 * backend's session is an HttpOnly cookie (__Host-soldi_session, see Soldi's
 * D6), so this is the one place that reads/writes it, mirroring what the
 * browser does for free on web.
 */
export const sessionCookieStore = {
  async read(): Promise<string | null> {
    return SecureStore.getItemAsync(SESSION_COOKIE_KEY);
  },

  async save(setCookieHeader: string): Promise<void> {
    const [cookiePair] = setCookieHeader.split(";");
    await SecureStore.setItemAsync(SESSION_COOKIE_KEY, cookiePair);
  },

  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(SESSION_COOKIE_KEY);
  },
};

export const cookieMiddleware = {
  async onRequest({ request }: { request: Request }) {
    const cookie = await sessionCookieStore.read();
    if (cookie) request.headers.set("Cookie", cookie);
    return request;
  },

  // Returns nothing: openapi-fetch rejects a returned response that fails `instanceof Response`, and React
  // Native's fetch Response is not the global class (SOLM-54).
  async onResponse({ response }: { response: Response }): Promise<void> {
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) await sessionCookieStore.save(setCookie);
    if (response.status === 401) await sessionCookieStore.clear();
  },
};
