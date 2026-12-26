import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { dateLocale } from "@/lib/i18n";

/** On the client's home: the note and dates their coach set. */
export function CoachAssignedCard() {
  const q = useQuery({
    queryKey: ["my", "coach-plan"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const [p, s] = await Promise.all([
        supabase
          .from("client_plans")
          .select("coach_notes")
          .eq("client_id", u.user.id)
          .maybeSingle(),
        supabase
          .from("client_schedule")
          .select("*")
          .eq("client_id", u.user.id)
          .gte("starts_at", new Date(Date.now() - 864e5).toISOString())
          .order("starts_at")
          .limit(5),
      ]);
      return { plan: p.data, schedule: s.data ?? [] };
    },
    refetchInterval: 60_000,
  });
  const plan = q.data?.plan;
  if (!q.data || (!plan?.coach_notes && q.data.schedule.length === 0)) return null;
  return (
    <section className="rounded-3xl bg-muted p-5">
      <h2 className="text-lg font-bold">From your coach</h2>
      {plan?.coach_notes && (
        <p translate="no" className="mt-1 whitespace-pre-line break-words">
          {plan.coach_notes}
        </p>
      )}
      {q.data.schedule.length > 0 && (
        <ul className="mt-3 space-y-2">
          {q.data.schedule.map((s) => (
            <li key={s.id}>
              <span className="block font-semibold">{s.title}</span>
              <span className="block text-muted-foreground">
                {new Date(s.starts_at).toLocaleString(dateLocale(), {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
