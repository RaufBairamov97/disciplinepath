import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AppError } from "@/lib/api/app-error";
import { authenticateToken } from "@/lib/api/auth.server";
import { withApi } from "@/lib/api/handler.server";
import { requireCoach, requireOwnClient } from "@/lib/api/messaging.server";
import { bearerToken, serviceClient, userScopedClient } from "@/lib/api/supabase.server";
import { validateBody } from "@/lib/api/validate";
import { PLAN_AMOUNTS } from "@/lib/plans";

const planSchema = z.object({
  clientId: z.string().uuid(),
  monthlyAmount: z
    .number()
    .refine((amount) => amount === 0 || PLAN_AMOUNTS.some((plan) => plan === amount)),
});

/**
 * Coach roster: the coach's own clients with activity, streaks and pending
 * (unanswered) log notes. Coach/admin only — verified as the caller before
 * any service-role read happens.
 */
export const Route = createFileRoute("/api/v1/coach/clients")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const scoped = userScopedClient(bearerToken(request));
        await requireCoach(scoped, user.id);

        const admin = serviceClient();

        const [
          pairsRes,
          adminRes,
          rolesRes,
          profilesRes,
          fitnessRes,
          notesRes,
          coachNotesRes,
          convRes,
          plansRes,
          checkInsRes,
        ] = await Promise.all([
          admin.from("client_coaches").select("client_id, open_since").eq("coach_id", user.id),
          scoped.rpc("has_role", { _user_id: user.id, _role: "admin" }),
          admin.from("user_roles").select("user_id, role").eq("role", "client"),
          admin.from("profiles").select("id, email, display_name, avatar_url, phone, created_at"),
          admin
            .from("user_profiles")
            .select(
              "user_id, goal, experience_level, age, height_cm, current_weight_kg, target_weight_kg, activity_level, target_kcal, protein_g, carbs_g, fat_g, current_streak, longest_streak, total_workouts, last_active_date, is_onboarded",
            ),
          admin.from("client_log_notes").select("id, user_id, log_type, content, tags, created_at"),
          admin.from("coach_notes").select("client_log_note_id"),
          admin.from("conversations").select("id, client_id, coach_id").eq("coach_id", user.id),
          admin.from("member_plans").select("user_id, monthly_amount, source, valid_until"),
          admin.from("check_ins").select("user_id").is("reviewed_at", null),
        ]);

        const firstError =
          pairsRes.error ??
          adminRes.error ??
          rolesRes.error ??
          profilesRes.error ??
          fitnessRes.error ??
          notesRes.error ??
          coachNotesRes.error ??
          convRes.error ??
          plansRes.error ??
          checkInsRes.error;
        if (firstError) throw AppError.internal("Could not load the roster", firstError);

        // Coaches get their own clients. Admins get everyone.
        const own = new Set((pairsRes.data ?? []).map((pair) => pair.client_id));
        const left = new Set(
          (pairsRes.data ?? []).filter((pair) => pair.open_since).map((pair) => pair.client_id),
        );
        const clientIds = new Set(
          (rolesRes.data ?? []).map((r) => r.user_id).filter((id) => adminRes.data || own.has(id)),
        );
        const answered = new Set((coachNotesRes.data ?? []).map((n) => n.client_log_note_id));
        const fitnessByUser = new Map((fitnessRes.data ?? []).map((f) => [f.user_id, f]));
        const conversationByClient = new Map((convRes.data ?? []).map((c) => [c.client_id, c.id]));

        const planByUser = new Map((plansRes.data ?? []).map((row) => [row.user_id, row]));
        const checkInsToReview = new Map<string, number>();
        for (const row of checkInsRes.data ?? []) {
          checkInsToReview.set(row.user_id, (checkInsToReview.get(row.user_id) ?? 0) + 1);
        }

        const notesByUser = new Map<string, typeof notesRes.data>();
        for (const note of notesRes.data ?? []) {
          const list = notesByUser.get(note.user_id) ?? [];
          list.push(note);
          notesByUser.set(note.user_id, list);
        }

        const clients = (profilesRes.data ?? [])
          .filter((p) => clientIds.has(p.id) && p.id !== user.id)
          .map((p) => {
            const fitness = fitnessByUser.get(p.id);
            const plan = planByUser.get(p.id);
            const notes = (notesByUser.get(p.id) ?? []).sort((a, b) =>
              b.created_at.localeCompare(a.created_at),
            );
            const pendingNotes = notes.filter((n) => !answered.has(n.id));
            const flagged = pendingNotes.filter((n) =>
              n.tags.some(
                (t) => t === "injury" || t === "joint_pain" || t === "substitution_request",
              ),
            );
            return {
              id: p.id,
              name: p.display_name ?? p.email ?? "Client",
              email: p.email,
              phone: p.phone ?? null,
              avatarUrl: p.avatar_url,
              joinedAt: p.created_at,
              goal: fitness?.goal ?? null,
              experienceLevel: fitness?.experience_level ?? null,
              age: fitness?.age ?? null,
              heightCm: fitness?.height_cm ?? null,
              currentWeightKg: fitness?.current_weight_kg ?? null,
              targetWeightKg: fitness?.target_weight_kg ?? null,
              activityLevel: fitness?.activity_level ?? null,
              currentStreak: fitness?.current_streak ?? 0,
              longestStreak: fitness?.longest_streak ?? 0,
              totalWorkouts: fitness?.total_workouts ?? 0,
              lastActiveDate: fitness?.last_active_date ?? null,
              targetKcal: fitness?.target_kcal ?? null,
              proteinG: fitness?.protein_g ?? null,
              carbsG: fitness?.carbs_g ?? null,
              fatG: fitness?.fat_g ?? null,
              conversationId: conversationByClient.get(p.id) ?? null,
              waitingForCoach: left.has(p.id),
              monthlyAmount: plan?.monthly_amount ?? 0,
              planSource: plan?.source ?? null,
              planValidUntil: plan?.valid_until ?? null,
              checkInsToReview: checkInsToReview.get(p.id) ?? 0,
              pendingNoteCount: pendingNotes.length,
              flaggedNoteCount: flagged.length,
              notes: notes.slice(0, 20).map((n) => ({
                id: n.id,
                logType: n.log_type,
                content: n.content,
                tags: n.tags,
                createdAt: n.created_at,
                answered: answered.has(n.id),
              })),
            };
          })
          .sort(
            (a, b) =>
              b.pendingNoteCount + b.checkInsToReview - (a.pendingNoteCount + a.checkInsToReview) ||
              a.name.localeCompare(b.name),
          );

        return { clients };
      }),

      // Add a client to the roster by email — grants the "client" role to an
      // existing account. Coach/admin only.
      POST: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const scoped = userScopedClient(bearerToken(request));
        await requireCoach(scoped, user.id);

        const body = (await request.json().catch(() => null)) as { email?: string } | null;
        const email = body?.email?.trim().toLowerCase();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          throw AppError.badRequest("Enter a valid email address.");
        }

        const admin = serviceClient();
        const { data: profile, error: profileError } = await admin
          .from("profiles")
          .select("id, email")
          .ilike("email", email)
          .maybeSingle();
        if (profileError) throw AppError.internal("Could not look up that account", profileError);
        if (!profile)
          throw AppError.notFound("No account with that email. Ask them to sign up first.");
        if (profile.id === user.id) throw AppError.badRequest("That's your own account.");

        const { data: pair, error: pairError } = await admin
          .from("client_coaches")
          .select("coach_id")
          .eq("client_id", profile.id)
          .maybeSingle();
        if (pairError) throw AppError.internal("Could not look up that client", pairError);
        if (pair && pair.coach_id !== user.id)
          throw AppError.forbidden("That client already has another coach.");

        const { error: roleError } = await admin
          .from("user_roles")
          .upsert({ user_id: profile.id, role: "client" }, { onConflict: "user_id,role" });
        if (roleError) throw AppError.internal("Could not add the client", roleError);
        // A new role pairs people with the first coach, so set this coach after it.
        const { error: joinError } = await admin
          .from("client_coaches")
          .upsert({ client_id: profile.id, coach_id: user.id });
        if (joinError) throw AppError.internal("Could not add the client", joinError);

        return { added: true, clientId: profile.id };
      }),

      // Set a client's plan by hand, for people who do not pay through Stripe.
      // An amount of 0 clears it; an active Stripe plan then applies again.
      PATCH: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const scoped = userScopedClient(bearerToken(request));
        await requireCoach(scoped, user.id);
        const { clientId, monthlyAmount } = await validateBody(request, planSchema);
        await requireOwnClient(scoped, clientId);

        const plans = serviceClient().from("member_plans");
        const { error } =
          monthlyAmount === 0
            ? await plans.delete().eq("user_id", clientId)
            : await plans.upsert({
                user_id: clientId,
                monthly_amount: monthlyAmount,
                source: "coach",
                valid_until: null,
              });
        if (error) throw AppError.internal("Could not save the plan", error);
        return { clientId, monthlyAmount };
      }),

      // Remove a client from the roster — revokes the "client" role. The
      // account and its data are kept; only coach access is removed.
      DELETE: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const scoped = userScopedClient(bearerToken(request));
        await requireCoach(scoped, user.id);

        const body = (await request.json().catch(() => null)) as { clientId?: string } | null;
        const clientId = body?.clientId;
        if (!clientId) throw AppError.badRequest("Missing clientId.");
        await requireOwnClient(scoped, clientId);

        const admin = serviceClient();
        const { error: pairError } = await admin
          .from("client_coaches")
          .delete()
          .eq("client_id", clientId);
        if (pairError) throw AppError.internal("Could not remove the client", pairError);
        const { error } = await admin
          .from("user_roles")
          .delete()
          .eq("user_id", clientId)
          .eq("role", "client");
        if (error) throw AppError.internal("Could not remove the client", error);

        return { removed: true };
      }),
    },
  },
});
