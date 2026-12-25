import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AppError } from "@/lib/api/app-error";
import { authenticateToken } from "@/lib/api/auth.server";
import { withApi } from "@/lib/api/handler.server";
import { validateBody } from "@/lib/api/validate";

const RESPONSE_TYPES = ["feedback", "adjustment_approved", "call_flagged"] as const;

const coachNoteSchema = z.object({
  clientLogNoteId: z.string().uuid(),
  content: z.string().trim().min(1).max(4000),
  responseType: z.enum(RESPONSE_TYPES).default("feedback"),
});

export const Route = createFileRoute("/api/v1/coach/notes")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const body = await validateBody(request, coachNoteSchema);

        const token = request.headers.get("authorization")!.slice("Bearer ".length);
        const { createClient } = await import("@supabase/supabase-js");
        const client = createClient(
          process.env["SUPABASE_URL"]!,
          process.env["SUPABASE_PUBLISHABLE_KEY"]!,
          {
            auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
            global: { headers: { Authorization: `Bearer ${token}` } },
          },
        );

        // Coach/admin gate — enforced again by the insert policy.
        const { data: isCoach } = await client.rpc("has_role", {
          _user_id: user.id,
          _role: "coach",
        });
        const { data: isAdmin } = await client.rpc("has_role", {
          _user_id: user.id,
          _role: "admin",
        });
        if (!isCoach && !isAdmin) throw AppError.forbidden("Coaches only");

        // The referenced client note must exist and be visible to this coach.
        const { data: parent } = await client
          .from("client_log_notes")
          .select("id")
          .eq("id", body.clientLogNoteId)
          .maybeSingle();
        if (!parent) throw AppError.notFound("Client log note not found");

        const { data, error } = await client
          .from("coach_notes")
          .insert({
            client_log_note_id: body.clientLogNoteId,
            coach_id: user.id,
            content: body.content,
            response_type: body.responseType,
          })
          .select("*")
          .single();

        if (error || !data) {
          throw AppError.internal("Could not save the coach note", error ?? undefined);
        }
        return Response.json(
          {
            success: true,
            data: {
              id: data.id,
              clientLogNoteId: data.client_log_note_id,
              coachId: data.coach_id,
              content: data.content,
              responseType: data.response_type,
              createdAt: data.created_at,
            },
          },
          { status: 201 },
        );
      }),
    },
  },
});
