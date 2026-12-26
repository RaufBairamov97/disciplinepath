import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AppError } from "@/lib/api/app-error";
import { authenticateToken } from "@/lib/api/auth.server";
import { withApi } from "@/lib/api/handler.server";
import { messagePayload, requireConversation, type MessageRow } from "@/lib/api/messaging.server";
import { notify } from "@/lib/api/push.server";
import { bearerToken, userScopedClient } from "@/lib/api/supabase.server";
import { validateBody } from "@/lib/api/validate";

const sendSchema = z.object({
  conversationId: z.string().uuid(),
  text: z.string().trim().min(1).max(4000),
});

export const Route = createFileRoute("/api/v1/messages/send")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const body = await validateBody(request, sendSchema);
        const client = userScopedClient(bearerToken(request));

        // RLS already restricts visibility; this gives a clean 404 instead of an insert error.
        const conversation = await requireConversation(client, body.conversationId);

        const { data, error } = await client
          .from("messages")
          .insert({
            conversation_id: body.conversationId,
            sender_id: user.id,
            text: body.text,
          })
          .select("*")
          .single();

        if (error || !data)
          throw AppError.internal("Could not send the message", error ?? undefined);
        const byCoach = conversation.coach_id === user.id;
        await notify(byCoach ? conversation.client_id : conversation.coach_id, {
          kind: "message",
          from: byCoach ? "coach" : "client",
        });
        return Response.json(
          { success: true, data: messagePayload(data as MessageRow) },
          { status: 201 },
        );
      }),
    },
  },
});
