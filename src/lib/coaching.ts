/** Check-ins, notes and health answers shared between a client and their coach. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth-context";
import { HEALTH_CONSENT_VERSION } from "@/lib/dp-types";
import { COACHING_MIN, planCovers } from "@/lib/plans";
import { checkStripeSubscription } from "@/lib/stripe.functions";

const PHOTO_BUCKET = "checkin-photos";
const PHOTO_LINK_SECONDS = 3600;

type CheckInRow = Database["public"]["Tables"]["check_ins"]["Row"];
export type SharedCheckIn = CheckInRow & { photoUrls: string[] };
export type NoteTag = Database["public"]["Enums"]["log_note_tag"];
export type NoteType = Database["public"]["Enums"]["log_note_type"];

/** Whether the signed-in client's plan reaches `minimum` dollars a month. */
export function usePlanAccess(minimum: number) {
  const { user } = useAuth();
  const syncWithStripe = useServerFn(checkStripeSubscription);
  return useQuery({
    queryKey: ["my", "plan", user?.id],
    enabled: Boolean(user),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      // Refreshes the saved plan, so an upgrade or renewal counts right away.
      await syncWithStripe().catch(() => null);
      const { data, error } = await supabase
        .from("member_plans")
        .select("monthly_amount, valid_until")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data && { monthlyAmount: data.monthly_amount, validUntil: data.valid_until };
    },
    select: (plan) => planCovers(plan, minimum),
  });
}

export const useCoachingAccess = () => usePlanAccess(COACHING_MIN);

export function useCheckIns(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["check-ins", userId],
    enabled: Boolean(userId),
    // Refetch before the photo links expire.
    staleTime: 60_000,
    refetchInterval: (PHOTO_LINK_SECONDS / 2) * 1000,
    queryFn: async (): Promise<SharedCheckIn[]> => {
      const { data, error } = await supabase
        .from("check_ins")
        .select("*")
        .eq("user_id", userId!)
        .order("day", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(26);
      if (error) throw error;
      const paths = data.flatMap((row) => row.photo_paths);
      const links = new Map<string, string>();
      if (paths.length > 0) {
        const signed = await supabase.storage
          .from(PHOTO_BUCKET)
          .createSignedUrls(paths, PHOTO_LINK_SECONDS);
        for (const link of signed.data ?? []) {
          if (link.path && link.signedUrl) links.set(link.path, link.signedUrl);
        }
      }
      return data.map((row) => ({
        ...row,
        photoUrls: row.photo_paths.flatMap((path) => links.get(path) ?? []),
      }));
    },
  });
}

export type NewCheckIn = {
  id: string;
  day: string;
  weight: number;
  energy: number;
  hunger: number;
  recovery: number;
  notes: string;
  /** Images as data URLs. */
  photos: string[];
};

export function useSendCheckIn(userId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ photos, ...checkIn }: NewCheckIn) => {
      if (!userId) throw new Error("Sign in to send a check-in.");
      const bucket = supabase.storage.from(PHOTO_BUCKET);
      const uploaded: string[] = [];
      try {
        for (const [index, photo] of photos.entries()) {
          const image = await (await fetch(photo)).blob();
          const extension = image.type.split("/")[1] ?? "jpeg";
          const path = `${userId}/${checkIn.id}/${index}.${extension}`;
          const { error } = await bucket.upload(path, image, { contentType: image.type });
          if (error) throw error;
          uploaded.push(path);
        }
        const { error } = await supabase
          .from("check_ins")
          .insert({ ...checkIn, user_id: userId, photo_paths: uploaded });
        if (error) throw error;
      } catch (error) {
        // Leave no photos behind for a check-in that was not saved.
        if (uploaded.length > 0) await bucket.remove(uploaded);
        throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["check-ins", userId] }),
  });
}

export function useReviewCheckIn(clientId: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; reply: string }) => {
      if (!user) throw new Error("Sign in again to review check-ins.");
      const { error } = await supabase
        .from("check_ins")
        .update({
          coach_reply: input.reply,
          reviewed_at: new Date().toISOString(),
          reviewed_by: user.id,
        })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["check-ins", clientId] });
      void queryClient.invalidateQueries({ queryKey: ["coach", "clients"] });
    },
  });
}

export function useMyNotes(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["my", "notes", userId],
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_log_notes")
        .select("id, log_type, content, tags, created_at, coach_notes(id, content, created_at)")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
  });
}

export function useSendNote(userId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (note: { type: NoteType; tag: NoteTag; content: string }) => {
      if (!userId) throw new Error("Sign in to send a note.");
      const { error } = await supabase
        .from("client_log_notes")
        .insert({ user_id: userId, log_type: note.type, tags: [note.tag], content: note.content });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["my", "notes", userId] }),
  });
}

/** Whether the client agreed to the consent wording that lets a coach read their health answers. */
export function useHealthSharing(userId: string | null | undefined) {
  const queryClient = useQueryClient();
  const queryKey = ["my", "health-sharing", userId];
  const status = useQuery({
    queryKey,
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessments")
        .select("consent_version")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return "no-answers" as const;
      return data.consent_version === HEALTH_CONSENT_VERSION
        ? ("shared" as const)
        : ("not-shared" as const);
    },
  });
  const share = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("assessments")
        .update({ consent_version: HEALTH_CONSENT_VERSION })
        .eq("user_id", userId!);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  return { status, share };
}

/** Deletes what the signed-in client shared with their coach. Throws if any part fails. */
export async function eraseSharedData(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;

  const checkIns = await supabase.from("check_ins").select("photo_paths").eq("user_id", userId);
  if (checkIns.error) throw checkIns.error;
  const paths = checkIns.data.flatMap((row) => row.photo_paths);
  if (paths.length > 0) {
    const removed = await supabase.storage.from(PHOTO_BUCKET).remove(paths);
    if (removed.error) throw removed.error;
  }
  const results = await Promise.all([
    supabase.from("check_ins").delete().eq("user_id", userId),
    supabase.from("client_log_notes").delete().eq("user_id", userId),
    supabase.from("session_bookings").delete().eq("client_id", userId),
  ]);
  for (const { error } of results) if (error) throw error;
}
