import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AppError } from "@/lib/api/app-error";
import { authenticateToken } from "@/lib/api/auth.server";
import { withApi } from "@/lib/api/handler.server";
import {
  conversationPayload,
  coachOf,
  isCoach,
  type ConversationRow,
} from "@/lib/api/messaging.server";
import { bearerToken, userScopedClient } from "@/lib/api/supabase.server";
import { validateBody } from "@/lib/api/validate";

const ensureSchema = z.object({
  /** Coaches say which client. Clients always get their own coach. */
  clientId: z.string().uuid().optional(),
});

export const Route = createFileRoute("/api/v1/messages/conversations")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      /** List every conversation the caller participates in, newest first. */
      GET: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const client = userScopedClient(bearerToken(request));

        const { data, error } = await client
          .from("conversations")
          .select("*")
          .or(`client_id.eq.${user.id},coach_id.eq.${user.id}`)
          .order("updated_at", { ascending: false });

        if (error) throw AppError.internal("Could not load conversations", error);
        return {
          conversations: (data ?? []).map((row) => conversationPayload(row as ConversationRow)),
        };
      }),

      /** Open (or create) the conversation between a client and a coach. */
      POST: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const body = await validateBody(request, ensureSchema);
        const client = userScopedClient(bearerToken(request));

        const callerIsCoach = await isCoach(client, user.id);
        const coachId = callerIsCoach ? user.id : await coachOf(client, user.id);
        const clientId = callerIsCoach ? body.clientId : user.id;

        if (!coachId || !clientId) {
          throw AppError.badRequest(
            callerIsCoach ? "clientId is required" : "You have no coach yet",
          );
        }

        const existing = await client
          .from("conversations")
          .select("*")
          .eq("client_id", clientId)
          .eq("coach_id", coachId)
          .maybeSingle();

        if (existing.data) {
          return Response.json(
            { success: true, data: conversationPayload(existing.data as ConversationRow) },
            { status: 200 },
          );
        }

        const { data, error } = await client
          .from("conversations")
          .insert({ client_id: clientId, coach_id: coachId })
          .select("*")
          .single();

        if (error || !data)
          throw AppError.internal("Could not open the conversation", error ?? undefined);
        return Response.json(
          { success: true, data: conversationPayload(data as ConversationRow) },
          { status: 201 },
        );
      }),
    },
  },
});
