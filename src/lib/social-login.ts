/** Google and Apple login. On Lovable it goes through Lovable, anywhere else straight to Supabase. */
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

const PROVIDERS = ["google", "apple"] as const;
export type SocialProvider = (typeof PROVIDERS)[number];

/** Set outside Lovable: the providers that are switched on in Supabase, like "google,apple". */
const switchedOn = import.meta.env["VITE_SOCIAL_LOGINS"] as string | undefined;

export const SOCIAL_LOGINS: readonly SocialProvider[] =
  switchedOn === undefined
    ? PROVIDERS
    : PROVIDERS.filter((provider) => switchedOn.split(",").includes(provider));

/** The browser leaves for the provider's page when this works. */
export async function socialLogin(provider: SocialProvider, returnTo: string) {
  if (switchedOn === undefined)
    return lovable.auth.signInWithOAuth(provider, { redirect_uri: returnTo });
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: returnTo },
  });
  return { error, redirected: !error };
}
