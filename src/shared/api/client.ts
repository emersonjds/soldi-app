import createClient from "openapi-fetch";

import { cookieMiddleware } from "./cookie-middleware";
import type { components, paths } from "./schema";

export type Schemas = components["schemas"];

// getsoldi.app serves soldi-api under /api through soldi-web's Caddy (D64), with the same session cookie.
export const apiBaseUrl = (configured: string | undefined, isDevelopment: boolean) =>
  configured ?? (isDevelopment ? "http://localhost:8080" : "https://getsoldi.app");

export const api = createClient<paths>({
  baseUrl: apiBaseUrl(process.env.EXPO_PUBLIC_API_URL, __DEV__),
  // The session cookie travels only through cookieMiddleware. "include" turns on iOS's native cookie jar, which
  // appends its copy to that header with a comma; the API answers 401 and the middleware drops the stored session.
  credentials: "omit",
  // Looked up per request: openapi-fetch otherwise captures the global fetch once, at import.
  fetch: (request: Request) => globalThis.fetch(request),
});

api.use(cookieMiddleware);

export class ApiError extends Error {
  readonly status: number;
  readonly errors: Schemas["FieldError"][];
  /** The problem `type`, `urn:soldi:error:<slug>` for a business rule. */
  readonly type?: string;
  /** The problem `detail` exactly as sent; absent when the message is only the status text. */
  readonly detail?: string;

  constructor(status: number, message: string, errors: Schemas["FieldError"][] = [], type?: string, detail?: string) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.type = type;
    this.detail = detail;
  }
}

type Result<Data> = {
  data?: Data;
  error?: { detail?: string; errors?: Schemas["FieldError"][]; type?: string };
  response: Response;
};

const problemOf = ({ error, response }: Result<unknown>) =>
  new ApiError(response.status, error?.detail ?? response.statusText, error?.errors, error?.type, error?.detail);

export const dataOrThrow = <Data>(result: Result<Data>): Data => {
  if (result.data !== undefined) return result.data;
  throw problemOf(result);
};

/** For answers without a body (204): only the status tells success. */
export const okOrThrow = (result: Result<unknown>) => {
  if (!result.response.ok) throw problemOf(result);
};
