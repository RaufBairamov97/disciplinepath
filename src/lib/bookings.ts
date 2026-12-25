/** In-person sessions between a client and their coach. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { SESSIONS_PER_MONTH } from "@/lib/plans";

export type Booking = Database["public"]["Tables"]["session_bookings"]["Row"];
export type BookingAnswer = "confirmed" | "declined" | "cancelled";

/** Postgres code for the rule that stops a coach confirming overlapping sessions. */
const OVERLAP = "23P01";

/** Raised by the database when the month's sessions are used up. */
const LIMIT_REACHED = "P0001";

/** Requested and confirmed sessions in the same (UTC) month as `date`. */
export function sessionsInMonth(bookings: Booking[], date: Date): number {
  const month = date.toISOString().slice(0, 7);
  return bookings.filter(
    (b) =>
      (b.status === "requested" || b.status === "confirmed") &&
      new Date(b.starts_at).toISOString().slice(0, 7) === month,
  ).length;
}

/** Clients get their own bookings and coaches get everyone's: the database decides. */
export function useBookings(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["bookings", userId],
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("session_bookings")
        .select("*")
        .order("starts_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
}

export function useRequestBooking(userId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      startsAt: Date;
      minutes: number;
      location: string;
      notes: string;
    }) => {
      if (!userId) throw new Error("Sign in to book a session.");
      const { error } = await supabase.from("session_bookings").insert({
        client_id: userId,
        starts_at: input.startsAt.toISOString(),
        ends_at: new Date(input.startsAt.getTime() + input.minutes * 60_000).toISOString(),
        location: input.location,
        notes: input.notes,
      });
      if (error?.code === LIMIT_REACHED) {
        throw new Error(`You have used your ${SESSIONS_PER_MONTH} sessions for that month.`);
      }
      if (error) throw new Error("Your request was not sent. Please try again.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bookings"] }),
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("session_bookings")
        .update({ status: "cancelled" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bookings"] }),
  });
}

export function useAnswerBooking(coachId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; status: BookingAnswer; reply: string }) => {
      if (!coachId) throw new Error("Sign in again to answer bookings.");
      const { error } = await supabase
        .from("session_bookings")
        .update({ status: input.status, coach_reply: input.reply, coach_id: coachId })
        .eq("id", input.id);
      if (error?.code === OVERLAP) {
        throw new Error("You already have a confirmed session at that time.");
      }
      if (error) throw new Error("That did not save. Please try again.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bookings"] }),
  });
}
