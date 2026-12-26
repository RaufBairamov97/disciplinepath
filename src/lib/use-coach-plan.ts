/** Reads and saves the changes a coach made for one client. */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth-context";
import { useCoachingAccess } from "@/lib/coaching";
import {
  caloriesOf,
  readMeals,
  readWorkouts,
  workoutsInWeek,
  type CoachMeals,
  type CoachWorkouts,
} from "@/lib/coach-plan";
import { computeMacros, useDP } from "@/lib/dp-store";
import { nextSession } from "@/lib/training-week";

const NO_CHANGES = { workouts: {} as CoachWorkouts, meals: {} as CoachMeals, notes: "" };

const planKey = (clientId: string | undefined) => ["coach-plan", clientId];

export function useClientPlan(clientId: string | undefined) {
  return useQuery({
    queryKey: planKey(clientId),
    enabled: Boolean(clientId),
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_plans")
        .select("workout_plan, nutrition_plan, coach_notes")
        .eq("client_id", clientId!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return NO_CHANGES;
      return {
        workouts: readWorkouts(data.workout_plan),
        meals: readMeals(data.nutrition_plan),
        notes: data.coach_notes,
      };
    },
  });
}

/** Saves only the part that changed, so workouts and meals never overwrite each other. */
export function useSaveClientPlan(clientId: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (part: { workouts: CoachWorkouts } | { meals: CoachMeals }) => {
      if (!user) throw new Error("Log in again to save.");
      const { error } = await supabase.from("client_plans").upsert(
        {
          client_id: clientId,
          updated_by: user.id,
          ...("workouts" in part
            ? { workout_plan: part.workouts as Json }
            : { nutrition_plan: part.meals as Json }),
        },
        { onConflict: "client_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: planKey(clientId) }),
  });
}

/**
 * The signed-in client's changes from their coach. Personal changes are part of
 * the coaching plans: without one, the app's own plan is used again.
 */
export function useMyCoachPlan() {
  const { user } = useAuth();
  const plan = useClientPlan(user?.id);
  const coaching = useCoachingAccess();
  const isChanged =
    plan.data !== undefined &&
    Object.keys(plan.data.workouts).length + Object.keys(plan.data.meals).length > 0;
  return {
    data: !user || (isChanged && coaching.data === false) ? NO_CHANGES : plan.data,
    isLoading: Boolean(user) && (plan.isLoading || (isChanged && coaching.isLoading)),
    retry: () => void plan.refetch(),
  };
}

/** This week's workouts, with the coach's changes. */
export function useMyWorkouts() {
  const { state } = useDP();
  const { data, isLoading, retry } = useMyCoachPlan();
  const { onboarding } = state.client;
  return React.useMemo(() => {
    // Never fall back to the app's plan here: the coach may have changed it for a reason.
    if (!data)
      return isLoading ? { status: "loading" as const } : { status: "failed" as const, retry };
    const { sessions, byCoach } = workoutsInWeek(data.workouts, onboarding);
    return {
      status: "ready" as const,
      plan: sessions,
      byCoach,
      next: nextSession(
        sessions,
        new Date(),
        workoutsInWeek(data.workouts, onboarding, 1).sessions,
      ),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- retry is new on every render
  }, [data, isLoading, onboarding]);
}

/** Puts the coach's daily targets in place of the app's, and back when they are removed. */
export function CoachTargetsSync() {
  const { state, setMacros } = useDP();
  const { data } = useMyCoachPlan();
  const { macros, onboarding } = state.client;
  const isClient = state.user?.role === "client" && state.user.provider !== "demo";
  const targets = data?.meals.targets;

  React.useEffect(() => {
    if (!isClient || !data || !macros) return;
    if (targets) {
      const same =
        macros.overriddenByCoach &&
        macros.protein === targets.protein &&
        macros.carbs === targets.carbs &&
        macros.fat === targets.fat;
      if (!same) setMacros({ ...targets, kcal: caloriesOf(targets), overriddenByCoach: true });
    } else if (macros.overriddenByCoach && onboarding) {
      setMacros(computeMacros(onboarding));
    }
  }, [isClient, data, targets, macros, onboarding, setMacros]);

  return null;
}
