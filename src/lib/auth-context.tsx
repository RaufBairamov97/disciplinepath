import * as React from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { setAuthTokenProvider } from "@/lib/api/client";

export type AuthProfile = {
  id: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

export type AuthRole = "client" | "coach" | "admin";

type AuthContextValue = {
  isLoading: boolean;
  isAuthenticated: boolean;
  token: string | null;
  user: User | null;
  profile: AuthProfile | null;
  roles: AuthRole[];
  hasRole: (role: AuthRole) => boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    displayName?: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [profile, setProfile] = React.useState<AuthProfile | null>(null);
  const [roles, setRoles] = React.useState<AuthRole[]>([]);

  // Let the API client attach the current access token and refresh on 401.
  React.useEffect(() => {
    setAuthTokenProvider({
      getToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
      refreshToken: async () =>
        (await supabase.auth.refreshSession()).data.session?.access_token ?? null,
    });
  }, []);

  React.useEffect(() => {
    let active = true;

    // Listener first, then the initial read — avoids missing an early event.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!active) return;
      setSession(next);
    });

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setIsLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user.id ?? null;

  React.useEffect(() => {
    if (!userId) {
      setProfile(null);
      setRoles([]);
      return;
    }
    let active = true;

    void (async () => {
      const [profileResult, rolesResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, email, display_name, avatar_url")
          .eq("id", userId)
          .maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId),
      ]);
      if (!active) return;

      const row = profileResult.data;
      setProfile(
        row
          ? {
              id: row.id,
              email: row.email ?? null,
              displayName: row.display_name ?? null,
              avatarUrl: row.avatar_url ?? null,
            }
          : null,
      );
      setRoles(((rolesResult.data ?? []) as { role: AuthRole }[]).map((r) => r.role));
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      isLoading,
      isAuthenticated: !!session?.user,
      token: session?.access_token ?? null,
      user: session?.user ?? null,
      profile,
      roles,
      hasRole: (role) => roles.includes(role),
      login: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message);
      },
      register: async (email, password, displayName) => {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            ...(displayName ? { data: { display_name: displayName } } : {}),
          },
        });
        if (error) throw new Error(error.message);
        return { needsEmailConfirmation: data.session === null };
      },
      logout: async () => {
        await supabase.auth.signOut();
        setSession(null);
        setProfile(null);
        setRoles([]);
      },
      refresh: async () => {
        const { data } = await supabase.auth.refreshSession();
        setSession(data.session);
      },
    }),
    [isLoading, session, profile, roles],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
