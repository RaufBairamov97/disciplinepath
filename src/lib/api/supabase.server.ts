/**
 * Server-side Supabase clients.
 *
 * `userScopedClient` forwards the caller's bearer token so row-level security
 * applies as that user. `serviceClient` bypasses RLS and is reserved for
 * trusted background jobs and for the few things no user may do themselves,
 * such as deleting an account. Pass it only ids that the server checked.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { AppError } from "./app-error";

export function userScopedClient(token: string): SupabaseClient<Database> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
  if (!url || !key) throw AppError.internal("Database is not configured");

  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        headers.set("Authorization", `Bearer ${token}`);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export function bearerToken(request: Request): string {
  return (request.headers.get("authorization") ?? "").split(" ")[1] ?? "";
}

export function serviceClient(): SupabaseClient<Database> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) throw AppError.internal("Background service is not configured");

  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        headers.set("Authorization", `Bearer ${key}`);
        return fetch(input, { ...init, headers });
      },
    },
  });
}
