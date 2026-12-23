import * as SecureStore from "expo-secure-store";

const SESSION_COOKIE_KEY = "soldi-session-cookie";
// The trusted-device marker (__Host-soldi_device): a sign-in from a known device skips the per-email throttle.
// It outlives the session, so neither a 401 nor sign-out deletes it.
const DEVICE_COOKIE_KEY = "soldi-device-cookie";

const ON_THIS_DEVICE_ONLY = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

const convertStoredCookies = async () => {
  for (const key of [SESSION_COOKIE_KEY, DEVICE_COOKIE_KEY]) {
    const cookiePair = await SecureStore.getItemAsync(key);
    if (cookiePair) await SecureStore.setItemAsync(key, cookiePair, ON_THIS_DEVICE_ONLY);
  }
};

let conversion: Promise<void> | undefined;

/** Up to 0.4.0 the cookies were saved with a protection that device backups carry. Every access waits for this one pass. */
const storedCookiesConverted = () => {
  conversion ??= convertStoredCookies().catch(() => undefined);
  return conversion;
};

// React Native joins several Set-Cookie headers with ", "; the API's cookies carry no Expires date to split on.
const pairsOf = (setCookieHeader: string) =>
  setCookieHeader.split(",").map((cookieLine) => cookieLine.split(";")[0].trim());

/**
 * React Native's fetch does not manage cookies like a browser: no automatic
 * Set-Cookie capture, no automatic Cookie header on the next request. The
 * backend's session is an HttpOnly cookie (__Host-soldi_session, see Soldi's
 * D6), so this is the one place that reads/writes it, mirroring what the
 * browser does for free on web.
 */
export const sessionCookieStore = {
  async read(): Promise<string | null> {
    await storedCookiesConverted();
    return SecureStore.getItemAsync(SESSION_COOKIE_KEY);
  },

  async save(setCookieHeader: string): Promise<void> {
    await storedCookiesConverted();
    for (const cookiePair of pairsOf(setCookieHeader)) {
      const [name, value] = cookiePair.split("=");
      const key = name.endsWith("soldi_device") ? DEVICE_COOKIE_KEY : SESSION_COOKIE_KEY;
      // Sign-out, password change and account deletion expire the session with an empty value.
      if (value) await SecureStore.setItemAsync(key, cookiePair, ON_THIS_DEVICE_ONLY);
      else await SecureStore.deleteItemAsync(key);
    }
  },

  async clear(): Promise<void> {
    await storedCookiesConverted();
    await SecureStore.deleteItemAsync(SESSION_COOKIE_KEY);
  },

  /** After account deletion the trusted-device marker names a user that no longer exists. */
  async forget(): Promise<void> {
    await sessionCookieStore.clear();
    await SecureStore.deleteItemAsync(DEVICE_COOKIE_KEY);
  },
};

let sessionEnded: () => void = () => undefined;

/** What else must go when the server ends the stored session; `shared` cannot import the entities that know. */
export const onSessionEnded = (listener: () => void) => {
  sessionEnded = listener;
};

type ResponseContext = { request: Request; response: Response; schemaPath: string };

/** Its 401 is a wrong password, not an ended session. */
const WRONG_PASSWORD_PATH = "/api/auth/sign-in";

export const cookieMiddleware = {
  async onRequest({ request }: { request: Request }) {
    const storedPairs = [await sessionCookieStore.read(), await SecureStore.getItemAsync(DEVICE_COOKIE_KEY)];
    const cookie = storedPairs.filter(Boolean).join("; ");
    if (cookie) request.headers.set("Cookie", cookie);
    return request;
  },

  // Returns nothing: openapi-fetch rejects a returned response that fails `instanceof Response`, and React
  // Native's fetch Response is not the global class (SOLM-54).
  async onResponse({ request, response, schemaPath }: ResponseContext): Promise<void> {
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) await sessionCookieStore.save(setCookie);
    if (response.status !== 401 || schemaPath === WRONG_PASSWORD_PATH) return;
    // A late 401 to a request sent before a re-sign-in must not drop the fresh session.
    const storedSession = await sessionCookieStore.read();
    const sentPairs = request.headers.get("Cookie")?.split("; ") ?? [];
    if (!storedSession || !sentPairs.includes(storedSession)) return;
    await sessionCookieStore.clear();
    sessionEnded();
  },
};
