/**
 * Server-side auth helpers.
 *
 * Passwords, access tokens (JWT) and refresh tokens are issued and rotated by
 * the managed auth service — we never store password hashes ourselves. Profile
 * data lives in public.profiles, roles in public.user_roles.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { AppError } from "./app-error";

export function createAuthClient(): SupabaseClient<Database> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
  if (!url || !key) throw AppError.internal("Auth service is not configured");

  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export type AuthenticatedUser = {
  id: string;
  email: string | null;
  isVerified: boolean;
  createdAt: string;
};

/**
 * `authenticateToken` — extracts the JWT from the Authorization: Bearer
 * header, verifies it with the auth server and returns the user. Throws a
 * 401 AppError on a missing, malformed, invalid or expired token.
 */
export async function authenticateToken(request: Request): Promise<AuthenticatedUser> {
  const header = request.headers.get("authorization") ?? "";
  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw AppError.unauthorized("Missing bearer token");
  }

  const supabase = createAuthClient();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    throw AppError.unauthorized("Invalid or expired token");
  }

  return {
    id: data.user.id,
    email: data.user.email ?? null,
    isVerified: Boolean(data.user.email_confirmed_at ?? data.user.confirmed_at),
    createdAt: data.user.created_at,
  };
}

export function sessionPayload(
  session: {
    access_token: string;
    refresh_token: string;
    expires_in?: number;
    expires_at?: number;
  } | null,
) {
  if (!session) return null;
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresIn: session.expires_in ?? null,
    expiresAt: session.expires_at ?? null,
    tokenType: "Bearer" as const,
  };
}

export function userPayload(
  user: {
    id: string;
    email?: string | null;
    email_confirmed_at?: string | null;
    confirmed_at?: string | null;
    created_at: string;
    updated_at?: string;
  } | null,
) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email ?? null,
    isVerified: Boolean(user.email_confirmed_at ?? user.confirmed_at),
    createdAt: user.created_at,
    updatedAt: user.updated_at ?? user.created_at,
  };
}
