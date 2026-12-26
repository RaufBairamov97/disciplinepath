/** Signed forms. The database keeps them, so they survive a lost phone. */
import { supabase } from "@/integrations/supabase/client";
import { WAIVER_VERSION, type Waiver } from "./dp-types";

const ALREADY_SIGNED = "23505";

/** The newest signed form, or null when there is none. Throws when it cannot be checked. */
export async function fetchWaiver(userId: string): Promise<Waiver | null> {
  const { data, error } = await supabase
    .from("signed_waivers")
    .select("id, full_name, signature, version, signed_at")
    .eq("user_id", userId)
    .order("signed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (
    data && {
      agreed: true,
      fullName: data.full_name,
      signature: data.signature,
      signedAt: data.signed_at,
      version: data.version,
      recordHash: data.id,
    }
  );
}

/** Saves the form and returns it as the database recorded it. */
export async function signWaiver(
  userId: string,
  form: { fullName: string; signature: string },
): Promise<Waiver> {
  const { error } = await supabase.from("signed_waivers").insert({
    user_id: userId,
    full_name: form.fullName,
    signature: form.signature,
    version: WAIVER_VERSION,
  });
  // Pressed twice, or signed on another device a moment ago.
  if (error && error.code !== ALREADY_SIGNED) throw error;
  const saved = await fetchWaiver(userId);
  if (!saved) throw new Error("The signed form was not saved");
  return saved;
}
