# DP Fitness — backend architecture

## Runtime reality

This app runs on TanStack Start deployed to an edge worker runtime, with
Postgres + auth + storage provided by Lovable Cloud. A standalone
Express/NestJS process and a Prisma/TypeORM TCP connection cannot run in that
runtime (no long-lived Node process, no raw Postgres socket, no runtime module
resolution). The backend layers below provide the same architecture — entry
point, DB layer, error handling, logging, validation — in the form this stack
actually executes.

| Requested piece            | Implementation here                                              |
| -------------------------- | ---------------------------------------------------------------- |
| `server.ts` + Express app  | `src/start.ts` (global request/function middleware, CSRF)          |
| Helmet / CORS / body parse | `src/lib/api/handler.server.ts` (`withApi`)                        |
| Graceful shutdown          | Handled by the platform; each request is isolated                  |
| Prisma / TypeORM           | Postgres via Lovable Cloud; schema changes through SQL migrations  |
| `AppError`                 | `src/lib/api/app-error.ts`                                         |
| Global error middleware    | `withApi` + `errorMiddleware` in `src/start.ts`                    |
| Winston / Morgan           | `src/lib/api/logger.server.ts` (`logger`, `logRequest`)            |
| Zod validation middleware  | `src/lib/api/validate.ts`                                          |

## Layers

```text
src/
  start.ts                     global middleware (auth bearer, CSRF, error page)
  lib/api/
    app-error.ts               AppError + typed codes/status mapping
    handler.server.ts          withApi(): logging, headers, CORS, error envelope
    logger.server.ts           structured JSON logger + access log
    validate.ts                validate/validateBody/validateQuery/zodValidator
  routes/api/public/*          external HTTP endpoints (webhooks, health, cron)
  lib/*.functions.ts           typed RPC for the app's own client
```

## Response contract

Success: `{ "success": true, "data": ... }`
Failure: `{ "success": false, "error": { "code": "NOT_FOUND", "message": "..." } }`

Status codes come from the `AppError` code (400/401/403/404/409/422/429/500).
Non-`AppError` throws are logged with a stack and returned as a generic 500 —
internals are never leaked to callers.

## Example endpoint

```ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { withApi } from "@/lib/api/handler.server";
import { validateBody } from "@/lib/api/validate";
import { AppError } from "@/lib/api/app-error";

const bodySchema = z.object({ weightKg: z.number().positive().max(500) });

export const Route = createFileRoute("/api/public/checkin")({
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const body = await validateBody(request, bodySchema);
        if (!request.headers.get("authorization")) throw AppError.unauthorized();
        return { recorded: body.weightKg };
      }),
    },
  },
});
```

## Database

Schema changes are applied as SQL migrations against the Lovable Cloud Postgres
instance. Every public table must ship with `GRANT`s, row level security
enabled, and policies scoped to `auth.uid()`. Server code reads through the
generated Supabase clients in `src/integrations/supabase/` — the authenticated
client for user-scoped reads, the admin client only for privileged work after
the caller has been verified.

## Configuration

Server-only values (`LOG_LEVEL`, `CORS_ALLOWED_ORIGINS`, provider secrets) are
read inside handlers via `process.env[...]` and stored in project secrets, never
committed. Client-safe values use `import.meta.env.VITE_*`. See `.env.example`.
