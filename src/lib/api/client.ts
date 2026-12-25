/**
 * Centralized fetch API client.
 *
 * - base URL from VITE_API_BASE_URL (falls back to same-origin "/api")
 * - request timeout with AbortController
 * - automatic JSON parsing (both success and error envelopes)
 * - structured ApiClientError for callers / TanStack Query
 */

export const API_BASE_URL: string =
  (import.meta.env["VITE_API_BASE_URL"] as string | undefined)?.replace(/\/$/, "") ?? "/api";

export const DEFAULT_TIMEOUT_MS = 15_000;

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(message: string, status: number, code = "REQUEST_FAILED", details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type RequestOptions = Omit<RequestInit, "body" | "method"> & {
  /** Query string params; undefined/null values are dropped. */
  params?: Record<string, string | number | boolean | undefined | null>;
  /** JSON body — serialized automatically. */
  body?: unknown;
  /** Per-request timeout override. */
  timeoutMs?: number;
};

function buildUrl(path: string, params?: RequestOptions["params"]) {
  const base = path.startsWith("http")
    ? path
    : `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  if (!params) return base;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    search.append(key, String(value));
  }
  const qs = search.toString();
  return qs ? `${base}${base.includes("?") ? "&" : "?"}${qs}` : base;
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  return await response.text();
}

/**
 * Auth interceptor hooks. AuthProvider registers these so every request
 * carries the current access token and a single refresh is attempted on 401.
 */
type AuthTokenProvider = {
  getToken: () => Promise<string | null>;
  refreshToken: () => Promise<string | null>;
};

let authTokenProvider: AuthTokenProvider | null = null;
let inFlightRefresh: Promise<string | null> | null = null;

export function setAuthTokenProvider(provider: AuthTokenProvider | null) {
  authTokenProvider = provider;
}

function refreshOnce(): Promise<string | null> {
  if (!authTokenProvider) return Promise.resolve(null);
  inFlightRefresh ??= authTokenProvider
    .refreshToken()
    .catch(() => null)
    .finally(() => {
      inFlightRefresh = null;
    });
  return inFlightRefresh;
}

async function send(
  method: string,
  path: string,
  options: RequestOptions,
  token: string | null,
  signal: AbortSignal,
): Promise<Response> {
  const { params, body, headers, timeoutMs: _timeout, signal: _signal, ...rest } = options;
  return fetch(buildUrl(path, params), {
    ...rest,
    method,
    signal,
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
    body: body === undefined ? null : JSON.stringify(body),
  });
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const signal = options.signal ?? controller.signal;

  try {
    let token = (await authTokenProvider?.getToken()) ?? null;
    let response = await send(method, path, options, token, signal);

    // 401 → refresh the session once, then retry the original request.
    if (response.status === 401 && authTokenProvider) {
      const refreshed = await refreshOnce();
      if (refreshed) {
        token = refreshed;
        response = await send(method, path, options, token, signal);
      }
    }

    const payload = await parseBody(response);

    if (!response.ok) {
      const envelope = payload as { error?: { code?: string; message?: string } } | null;
      throw new ApiClientError(
        envelope?.error?.message ?? `Request failed with status ${response.status}`,
        response.status,
        envelope?.error?.code ?? "REQUEST_FAILED",
        payload,
      );
    }

    return payload as T;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiClientError("The request timed out. Please try again.", 408, "TIMEOUT");
    }
    throw new ApiClientError(
      error instanceof Error ? error.message : "Network request failed",
      0,
      "NETWORK_ERROR",
      error,
    );
  } finally {
    clearTimeout(timer);
  }
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) => request<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("POST", path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PUT", path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PATCH", path, { ...options, body }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>("DELETE", path, options),
};

/** Stable query keys for TanStack Query. */
export const queryKeys = {
  health: ["api", "health"] as const,
  dailyQuote: (dateKey: string) => ["content", "daily-quote", dateKey] as const,
  assessment: (userId: string) => ["assessment", userId] as const,
  workouts: (userId: string) => ["workouts", userId] as const,
  checkins: (userId: string) => ["checkins", userId] as const,
};
