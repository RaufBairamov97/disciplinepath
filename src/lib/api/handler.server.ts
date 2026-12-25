import { AppError, isAppError } from "./app-error";
import { logRequest, logger, serializeError } from "./logger.server";

/**
 * Global API middleware: request logging, security headers, CORS and
 * centralized error handling. Wrap any API route handler with `withApi`.
 *
 * Every response — success or failure — uses the same envelope:
 *   success: { success: true, data: ... }
 *   failure: { success: false, error: { code, message } }
 */
export type ApiHandlerContext = { request: Request; requestId: string };
export type ApiHandler = (ctx: ApiHandlerContext) => Promise<unknown> | unknown;

const SECURITY_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "cross-origin-opener-policy": "same-origin",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
};

function allowedOrigins(): string[] {
  return (process.env["CORS_ALLOWED_ORIGINS"] ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  if (!origin) return {};
  const allowed = allowedOrigins();
  if (!allowed.includes(origin) && !allowed.includes("*")) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type,authorization,apikey",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

export function withApi(handler: ApiHandler) {
  return async ({ request }: { request: Request }): Promise<Response> => {
    const requestId = crypto.randomUUID();
    const startedAt = Date.now();
    const url = new URL(request.url);
    const baseHeaders = {
      ...SECURITY_HEADERS,
      ...corsHeaders(request),
      "x-request-id": requestId,
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: baseHeaders });
    }

    try {
      const result = await handler({ request, requestId });
      if (result instanceof Response) {
        for (const [key, value] of Object.entries(baseHeaders)) {
          result.headers.set(key, value);
        }
        logRequest({
          requestId,
          method: request.method,
          path: url.pathname,
          status: result.status,
          durationMs: Date.now() - startedAt,
        });
        return result;
      }
      logRequest({
        requestId,
        method: request.method,
        path: url.pathname,
        status: 200,
        durationMs: Date.now() - startedAt,
      });
      return json({ success: true, data: result ?? null }, 200, baseHeaders);
    } catch (error) {
      const appError = isAppError(error) ? error : AppError.internal("Something went wrong", error);

      if (!isAppError(error)) {
        logger.error("Unhandled API error", {
          requestId,
          path: url.pathname,
          error: serializeError(error),
        });
      }

      logRequest({
        requestId,
        method: request.method,
        path: url.pathname,
        status: appError.status,
        durationMs: Date.now() - startedAt,
        error: appError,
      });

      return json(appError.toJSON(), appError.status, baseHeaders);
    }
  };
}
