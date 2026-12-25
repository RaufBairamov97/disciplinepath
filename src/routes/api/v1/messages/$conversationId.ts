import { createFileRoute } from "@tanstack/react-router";

import { AppError } from "@/lib/api/app-error";
import { authenticateToken } from "@/lib/api/auth.server";
import { withApi } from "@/lib/api/handler.server";
import {
  conversationPayload,
  messagePayload,
  requireConversation,
  type MessageRow,
} from "@/lib/api/messaging.server";
import { bearerToken, userScopedClient } from "@/lib/api/supabase.server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/api/v1/messages/$conversationId")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      /** Full message history for a conversation; marks incoming messages read. */
      GET: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const conversationId = new URL(request.url).pathname.split("/").filter(Boolean).pop() ?? "";
        if (!UUID.test(conversationId)) throw AppError.badRequest("Invalid conversation id");

        const client = userScopedClient(bearerToken(request));
        const conversation = await requireConversation(client, conversationId);

        const { data, error } = await client
          .from("messages")
          .select("*")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true });

        if (error) throw AppError.internal("Could not load messages", error);

        const rows = (data ?? []) as MessageRow[];
        const unread = rows.filter((m) => m.sender_id !== user.id && !m.read_status);
        if (unread.length > 0) {
          await client
            .from("messages")
            .update({ read_status: true })
            .in(
              "id",
              unread.map((m) => m.id),
            );
        }

        return {
          conversation: conversationPayload(conversation),
          messages: rows.map((row) =>
            messagePayload(
              unread.some((m) => m.id === row.id) ? { ...row, read_status: true } : row,
            ),
          ),
        };
      }),
    },
  },
});
