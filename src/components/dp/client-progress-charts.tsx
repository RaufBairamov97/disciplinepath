import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Folder } from "@/components/dp/folder";
import { Choice } from "@/components/dp/plain";
import { TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { kgToLb } from "@/lib/units";

const RANGES = [7, 30, 90] as const;
const tick = { fill: "var(--muted-foreground)", fontSize: 11 };
const tip = {
  contentStyle: {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    fontSize: 12,
  },
  labelStyle: { color: "var(--foreground)" },
  itemStyle: { color: "var(--foreground)" },
};

export function ClientProgress({ clientId, workouts }: { clientId: string; workouts: number }) {
  return (
    <Folder
      icon={TrendingUp}
      name="Progress"
      detail={`${workouts} ${workouts === 1 ? "workout" : "workouts"} done`}
    >
      <Charts clientId={clientId} />
    </Folder>
  );
}

function Charts({ clientId }: { clientId: string }) {
  const [range, setRange] = React.useState<(typeof RANGES)[number]>(30);
  const q = useQuery({
    queryKey: ["coach", "progress", clientId, range],
    queryFn: async () => {
      const since = new Date(Date.now() - range * 864e5).toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from("client_daily_progress")
        .select("*")
        .eq("user_id", clientId)
        .gte("day", since)
        .order("day");
      if (error) throw error;
      return data;
    },
    refetchInterval: 60_000,
  });

  const rows = (q.data ?? []).map((r) => ({
    day: r.day.slice(5),
    weight: r.weight == null ? null : kgToLb(Number(r.weight)),
    rating: r.checkin_rating == null ? null : Number(r.checkin_rating),
    workouts: r.workouts_completed,
    adherence:
      r.kcal_target && r.kcal > 0
        ? Math.max(0, Math.round(100 - (Math.abs(r.kcal - r.kcal_target) / r.kcal_target) * 100))
        : null,
  }));

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {RANGES.map((r) => (
          <Choice
            key={r}
            active={r === range}
            className={r === range ? "min-h-12" : "min-h-12 bg-background"}
            onClick={() => setRange(r)}
          >
            {r} days
          </Choice>
        ))}
      </div>
      {q.isLoading ? (
        <p className="mt-4 text-muted-foreground">Loading…</p>
      ) : q.isError ? (
        <p className="mt-4">It could not load. Check your internet and refresh.</p>
      ) : rows.length === 0 ? (
        <p className="mt-4">Nothing in these days. It fills up as they train, eat and check in.</p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Chart title="Weight (lb)">
            <LineChart data={rows}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="day" tick={tick} />
              <YAxis tick={tick} domain={["auto", "auto"]} width={36} />
              <Tooltip {...tip} />
              <Line
                type="monotone"
                dataKey="weight"
                name="Weight"
                stroke="var(--foreground)"
                strokeWidth={2}
                connectNulls
                dot={{ r: 3 }}
              />
            </LineChart>
          </Chart>
          <Chart title="Check-in rating">
            <LineChart data={rows}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="day" tick={tick} />
              <YAxis tick={tick} width={36} />
              <Tooltip {...tip} />
              <Line
                type="monotone"
                dataKey="rating"
                name="Rating"
                stroke="var(--foreground)"
                strokeWidth={2}
                connectNulls
                dot={{ r: 3 }}
              />
            </LineChart>
          </Chart>
          <Chart title="Workouts done that week">
            <BarChart data={rows}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="day" tick={tick} />
              <YAxis tick={tick} allowDecimals={false} width={36} />
              <Tooltip {...tip} cursor={{ fill: "var(--surface)" }} />
              <Bar dataKey="workouts" name="Workouts" fill="var(--foreground)" />
            </BarChart>
          </Chart>
          <Chart title="How close to their calories, %">
            <BarChart data={rows}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="day" tick={tick} />
              <YAxis tick={tick} domain={[0, 100]} width={36} />
              <Tooltip {...tip} cursor={{ fill: "var(--surface)" }} />
              <Bar dataKey="adherence" name="Close to target, %" fill="var(--muted-foreground)" />
            </BarChart>
          </Chart>
        </div>
      )}
    </div>
  );
}

function Chart({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <div className="rounded-2xl bg-background p-4">
      <p className="font-semibold">{title}</p>
      <div className="mt-2 h-44">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
