/**
 * Messaging server helpers: conversation access, payload shaping and the
 * coach/admin role gate shared by the messaging + coach dashboard endpoints.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { AppError } from "./app-error";

export type ConversationRow = {
  id: string;
  client_id: string;
  coach_id: string;
  created_at: string;
  updated_at: string;
};

export type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  text: string;
  read_status: boolean;
  created_at: string;
};

export function conversationPayload(row: ConversationRow) {
  return {
    id: row.id,
    clientId: row.client_id,
    coachId: row.coach_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function messagePayload(row: MessageRow) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    text: row.text,
    readStatus: row.read_status,
    createdAt: row.created_at,
  };
}

export async function isCoach(client: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const [coach, admin] = await Promise.all([
    client.rpc("has_role", { _user_id: userId, _role: "coach" }),
    client.rpc("has_role", { _user_id: userId, _role: "admin" }),
  ]);
  return Boolean(coach.data) || Boolean(admin.data);
}

export async function requireCoach(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<void> {
  if (!(await isCoach(client, userId))) throw AppError.forbidden("Coaches only");
}

/**
 * The coach a client talks to when none is specified. Reads roles with the
 * service client because clients cannot see other people's role rows.
 */
export async function defaultCoachId(admin: SupabaseClient<Database>): Promise<string | null> {
  const { data, error } = await admin
    .from("user_roles")
    .select("user_id, role, created_at")
    .in("role", ["coach", "admin"])
    .order("role", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(1);

  if (error) throw AppError.internal("Could not find a coach", error);
  return data?.[0]?.user_id ?? null;
}

/** Loads a conversation the caller participates in, or throws 404. */
export async function requireConversation(
  client: SupabaseClient<Database>,
  conversationId: string,
): Promise<ConversationRow> {
  const { data, error } = await client
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .maybeSingle();

  if (error) throw AppError.internal("Could not load the conversation", error);
  if (!data) throw AppError.notFound("Conversation not found");
  return data as ConversationRow;
}
