import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as ReTooltip,
  XAxis,
  YAxis,
} from "recharts";

export type WeightPoint = { date: string; weight: number };

/** Lazy-loaded on the check-ins route so recharts stays out of the initial bundle. */
export default function WeightChart({ data }: { data: WeightPoint[] }) {
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="var(--color-border)" vertical={false} />
          <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={11} />
          <YAxis
            domain={["dataMin - 1", "dataMax + 1"]}
            stroke="var(--color-muted-foreground)"
            fontSize={11}
            width={38}
          />
          <ReTooltip
            contentStyle={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              color: "var(--color-foreground)",
            }}
          />
          <Line
            type="monotone"
            dataKey="weight"
            stroke="var(--color-foreground)"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
