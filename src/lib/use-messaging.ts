/**
 * Real-time direct messaging.
 *
 * History and sending go through the API (`/api/v1/messages/*`), which is the
 * source of truth and enforces access. Live delivery rides on the database's
 * realtime stream so both sides see a message the moment it lands — no polling.
 */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { apiClient } from "@/lib/api/client";

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  readStatus: boolean;
  createdAt: string;
};

export type Conversation = {
  id: string;
  clientId: string;
  coachId: string;
  createdAt: string;
  updatedAt: string;
};

type ThreadEnvelope = { data: { conversation: Conversation; messages: ChatMessage[] } };
type ConversationEnvelope = { data: Conversation };
type ConversationsEnvelope = { data: { conversations: Conversation[] } };

export const messagingKeys = {
  conversations: ["messages", "conversations"] as const,
  thread: (conversationId: string) => ["messages", "thread", conversationId] as const,
};

export function useConversations(enabled = true) {
  return useQuery({
    queryKey: messagingKeys.conversations,
    queryFn: async () =>
      (await apiClient.get<ConversationsEnvelope>("/v1/messages/conversations")).data.conversations,
    enabled,
    staleTime: 30_000,
  });
}

/**
 * Opens (creating if needed) the conversation for the signed-in user.
 * Coaches pass the client's id; clients may pass a coach id or leave it blank
 * to reach their assigned coach.
 */
export function useEnsureConversation(
  params: { clientId?: string; coachId?: string },
  enabled = true,
) {
  const key = params.clientId ?? params.coachId ?? "default";
  return useQuery({
    queryKey: ["messages", "conversation", key],
    queryFn: async () =>
      (await apiClient.post<ConversationEnvelope>("/v1/messages/conversations", params)).data,
    enabled,
    staleTime: Infinity,
    retry: false,
  });
}

export function useThread(conversationId: string | null | undefined) {
  const queryClient = useQueryClient();
  const enabled = Boolean(conversationId);

  const query = useQuery({
    queryKey: messagingKeys.thread(conversationId ?? "none"),
    queryFn: async () =>
      (await apiClient.get<ThreadEnvelope>(`/v1/messages/${conversationId}`)).data,
    enabled,
  });

  // Live delivery: append rows as they are inserted for this conversation.
  React.useEffect(() => {
    if (!conversationId) return;
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as {
            id: string;
            conversation_id: string;
            sender_id: string;
            text: string;
            read_status: boolean;
            created_at: string;
          };
          queryClient.setQueryData<ThreadEnvelope["data"]>(
            messagingKeys.thread(conversationId),
            (prev) => {
              if (!prev) return prev;
              if (prev.messages.some((m) => m.id === row.id)) return prev;
              return {
                ...prev,
                messages: [
                  ...prev.messages,
                  {
                    id: row.id,
                    conversationId: row.conversation_id,
                    senderId: row.sender_id,
                    text: row.text,
                    readStatus: row.read_status,
                    createdAt: row.created_at,
                  },
                ],
              };
            },
          );
          void queryClient.invalidateQueries({ queryKey: messagingKeys.conversations });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, queryClient]);

  return query;
}

export function useSendMessage(conversationId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (text: string) => {
      if (!conversationId) throw new Error("No conversation open");
      const res = await apiClient.post<{ data: ChatMessage }>("/v1/messages/send", {
        conversationId,
        text,
      });
      return res.data;
    },
    onSuccess: (message) => {
      queryClient.setQueryData<ThreadEnvelope["data"]>(
        messagingKeys.thread(message.conversationId),
        (prev) =>
          !prev || prev.messages.some((m) => m.id === message.id)
            ? prev
            : { ...prev, messages: [...prev.messages, message] },
      );
    },
  });
}

/** How many messages the signed-in person has not read yet. */
export function useUnreadMessages(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["messages", "unread", userId],
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("read_status", false)
        .neq("sender_id", userId!);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

/** For coaches: how many unread messages each client sent. */
export function useUnreadByClient(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["messages", "unread", userId, "by-client"],
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("sender_id")
        .eq("read_status", false)
        .neq("sender_id", userId!)
        .limit(1000);
      if (error) throw error;
      const counts: Record<string, number> = {};
      for (const { sender_id } of data) counts[sender_id] = (counts[sender_id] ?? 0) + 1;
      return counts;
    },
  });
}
