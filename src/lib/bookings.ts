/** In-person sessions between a client and their coach. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { SESSIONS_PER_MONTH } from "@/lib/plans";

export type Booking = Database["public"]["Tables"]["session_bookings"]["Row"];
export type BookingAnswer = "confirmed" | "declined" | "cancelled";

/** Start times people can book, in 24-hour time. Change these to change the coach's hours. */
export const TRAINING_TIMES = ["08:00", "10:00", "12:00", "15:00", "17:00", "19:00"] as const;
/** Days without sessions. 0 is Sunday. */
export const DAYS_OFF = [0];
export const SESSION_MINUTES = 60;
export const PLACES = ["Gym", "Court", "Home"] as const;

/** The coach already has a different session that overlaps this one. */
const OVERLAP = "23P01";
/** This person already asked for the same time. */
const ALREADY_ASKED = "23505";
/** A limit was reached: sessions this month, or people in one session. */
const LIMIT_REACHED = "P0001";

export const formatDay = (at: string | Date) =>
  new Date(at).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
export const formatTime = (at: string | Date) =>
  new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(":00", "");

export const isOpen = (b: Booking) => b.status === "requested" || b.status === "confirmed";

/** Requested and confirmed sessions in the same (UTC) month as `date`. */
export function sessionsInMonth(bookings: Booking[], date: Date): number {
  const month = date.toISOString().slice(0, 7);
  return bookings.filter(
    (b) => isOpen(b) && new Date(b.starts_at).toISOString().slice(0, 7) === month,
  ).length;
}

/**
 * Sessions from the start of this month on, soonest first. Clients get their
 * own and coaches get everyone's: the database decides.
 */
export function useBookings(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["bookings", userId],
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("session_bookings")
        .select("*")
        .gte("starts_at", `${new Date().toISOString().slice(0, 7)}-01T00:00:00Z`)
        .order("starts_at")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
}

/** Times that already have two people, as timestamps. Never says who. */
export function useFullSessions(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["bookings", "full", userId],
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("full_sessions");
      if (error) throw error;
      return data.map((at) => new Date(at).getTime());
    },
  });
}

export function useRequestBooking(userId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { startsAt: Date; location: string }) => {
      if (!userId) throw new Error("Sign in to book a session.");
      const { error } = await supabase.from("session_bookings").insert({
        client_id: userId,
        starts_at: input.startsAt.toISOString(),
        ends_at: new Date(input.startsAt.getTime() + SESSION_MINUTES * 60_000).toISOString(),
        location: input.location,
      });
      if (error?.code === ALREADY_ASKED) throw new Error("You already asked for that time.");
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
    mutationFn: async (input: { id: string; status: BookingAnswer; comment?: string }) => {
      if (!coachId) throw new Error("Sign in again to answer bookings.");
      const { error } = await supabase
        .from("session_bookings")
        .update({
          status: input.status,
          coach_id: coachId,
          ...(input.comment ? { coach_reply: input.comment } : {}),
        })
        .eq("id", input.id);
      if (error?.code === OVERLAP) {
        throw new Error("You already have another session at that time.");
      }
      if (error?.code === LIMIT_REACHED) throw new Error("That session already has two people.");
      if (error) throw new Error("That did not save. Please try again.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bookings"] }),
  });
}

/** Puts a confirmed session in the person's own calendar app. */
export function downloadCalendarFile(booking: Booking) {
  const stamp = (at: string | Date) => new Date(at).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const text = (value: string) =>
    value.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
  const file = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DP//Sessions//EN",
    "BEGIN:VEVENT",
    `UID:${booking.id}@dp`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(booking.starts_at)}`,
    `DTEND:${stamp(booking.ends_at)}`,
    "SUMMARY:Training session",
    `LOCATION:${text(booking.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "training-session.ics";
  link.click();
  URL.revokeObjectURL(url);
}
