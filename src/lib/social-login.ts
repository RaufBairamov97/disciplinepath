/** Google and Apple login. On Lovable it goes through Lovable, anywhere else straight to Supabase. */
import { useQuery } from "@tanstack/react-query";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { ON_LOVABLE } from "@/lib/host";

const PROVIDERS = ["google", "apple"] as const;
export type SocialProvider = (typeof PROVIDERS)[number];

/** Which logins are switched on. Supabase says so itself, so a button shows only when it works. */
export function useSocialLogins(): readonly SocialProvider[] {
  const { data } = useQuery({
    queryKey: ["social-logins"],
    enabled: !ON_LOVABLE,
    staleTime: Infinity,
    queryFn: async (): Promise<SocialProvider[]> => {
      const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;
      const response = await fetch(`${import.meta.env["VITE_SUPABASE_URL"]}/auth/v1/settings`, {
        headers: { apikey: key },
      });
      if (!response.ok) throw new Error("Could not read the login settings");
      const { external } = (await response.json()) as { external?: Record<string, boolean> };
      return PROVIDERS.filter((provider) => external?.[provider] === true);
    },
  });
  return ON_LOVABLE ? PROVIDERS : (data ?? []);
}

/** The browser leaves for the provider's page when this works. */
export async function socialLogin(provider: SocialProvider, returnTo: string) {
  if (ON_LOVABLE) return lovable.auth.signInWithOAuth(provider, { redirect_uri: returnTo });
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: returnTo },
  });
  return { error, redirected: !error };
}

/** Google and Apple send people back with this in the address when it did not work. */
export function socialLoginFailed(): boolean {
  const { search, hash } = window.location;
  return [search, hash.replace(/^#/, "?")].some((part) => new URLSearchParams(part).has("error"));
}
