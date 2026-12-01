import createClient from "openapi-fetch";

import { cookieMiddleware } from "./cookie-middleware";
import type { components, paths } from "./schema";

export type Schemas = components["schemas"];

/**
 * The API base URL. Points at the same axum backend the web app uses
 * (see Soldi's crates/soldi-server), configurable per environment via
 * EXPO_PUBLIC_API_URL (set in .env or eas.json per build profile).
 */
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8080";

export const api = createClient<paths>({
  baseUrl: API_URL,
  credentials: "include",
  // Looked up per request: openapi-fetch otherwise captures the global fetch once, at import.
  fetch: (request: Request) => globalThis.fetch(request),
});

api.use(cookieMiddleware);

export class ApiError extends Error {
  readonly status: number;
  readonly errors: Schemas["FieldError"][];
  /** The problem `type`, `urn:soldi:error:<slug>` for a business rule. */
  readonly type?: string;

  constructor(status: number, detail: string, errors: Schemas["FieldError"][] = [], type?: string) {
    super(detail);
    this.status = status;
    this.errors = errors;
    this.type = type;
  }
}

type Result<Data> = {
  data?: Data;
  error?: { detail?: string; errors?: Schemas["FieldError"][]; type?: string };
  response: Response;
};

const problemOf = ({ error, response }: Result<unknown>) =>
  new ApiError(response.status, error?.detail ?? response.statusText, error?.errors, error?.type);

export const dataOrThrow = <Data>(result: Result<Data>): Data => {
  if (result.data !== undefined) return result.data;
  throw problemOf(result);
};
