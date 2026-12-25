import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Camera, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { AppShell, EmptyState, LoadingScreen, useDPGate } from "@/components/dp/app-shell";

import { useDP, todayKey, uid } from "@/lib/dp-store";
import { checkInInputSchema, firstIssue, isSafeImageDataUrl } from "@/lib/dp-validation";

const WeightChart = React.lazy(() => import("@/components/dp/weight-chart"));
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

export const Route = createFileRoute("/checkins")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Weekly check-ins — DP" },
      {
        name: "description",
        content:
          "Submit weight, progress photos and 1-10 ratings for energy, hunger and recovery, then watch the trend.",
      },
      { property: "og:title", content: "Weekly check-ins — DP" },
      {
        property: "og:description",
        content: "Weight, photos and honest ratings — trends, not vibes.",
      },
    ],
  }),
  component: CheckInsPage,
});

function CheckInsPage() {
  const { ready, allowed } = useDPGate();
  const { state, addCheckIn } = useDP();

  const [weight, setWeight] = React.useState("");
  const [energy, setEnergy] = React.useState([7]);
  const [hunger, setHunger] = React.useState([5]);
  const [recovery, setRecovery] = React.useState([7]);
  const [notes, setNotes] = React.useState("");
  const [photos, setPhotos] = React.useState<string[]>([]);

  if (!ready || !allowed) return <LoadingScreen />;

  const c = state.client;
  const chart = [...c.checkins]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((ci) => ({ date: ci.date.slice(5), weight: ci.weight }));

  const onFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files)
      .slice(0, 3)
      .forEach((file) => {
        if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
          toast.error("Unsupported file", { description: "Use a PNG, JPEG, WebP or GIF photo." });
          return;
        }
        if (file.size > MAX_PHOTO_BYTES) {
          toast.error("Photo too large", { description: "Keep progress photos under 4MB." });
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => toast.error("That photo could not be read. Try another one.");
        reader.onload = () => {
          const result = String(reader.result);
          if (!isSafeImageDataUrl(result)) {
            toast.error("That file was rejected for safety reasons.");
            return;
          }
          setPhotos((p) => [...p, result].slice(0, 3));
        };
        reader.readAsDataURL(file);
      });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = checkInInputSchema.safeParse({
      weight: Number(weight),
      energy: energy[0] as number,
      hunger: hunger[0] as number,
      recovery: recovery[0] as number,
      notes,
    });
    if (!parsed.success) {
      toast.error(firstIssue(parsed.error, "Check your check-in values."));
      return;
    }
    addCheckIn({
      id: uid(),
      date: todayKey(),
      ...parsed.data,
      photos: photos.filter(isSafeImageDataUrl),
      reviewed: false,
    });
    setWeight("");
    setNotes("");
    setPhotos([]);
    toast.success("Check-in submitted. Your coach reviews it next.");
  };

  return (
    <AppShell>
      <p className="dp-kicker">DP Check-ins</p>
      <h1 className="dp-display text-3xl font-black uppercase tracking-tight">Weekly check-in</h1>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <form onSubmit={submit} className="space-y-5 border border-border bg-card p-5">
          <div className="space-y-2">
            <Label htmlFor="weight">Body weight (kg)</Label>
            <Input
              id="weight"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="e.g. 82.4"
            />
          </div>

          {[
            {
              label: "Energy",
              v: energy,
              s: setEnergy,
              hint: "How switched-on did you feel this week?",
            },
            {
              label: "Hunger",
              v: hunger,
              s: setHunger,
              hint: "1 = never hungry, 10 = constantly hungry.",
            },
            {
              label: "Recovery",
              v: recovery,
              s: setRecovery,
              hint: "Soreness, sleep quality, readiness.",
            },
          ].map((r) => (
            <div key={r.label} className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label>{r.label}</Label>
                <span className="dp-display text-lg font-black">{r.v[0]}/10</span>
              </div>
              <Slider min={1} max={10} step={1} value={r.v} onValueChange={r.s} />
              <p className="text-xs text-muted-foreground">{r.hint}</p>
            </div>
          ))}

          <div className="space-y-2">
            <Label htmlFor="photos">Progress photos (up to 3)</Label>
            <div className="flex items-center gap-3">
              <Button asChild variant="outline" size="sm">
                <label htmlFor="photos" className="cursor-pointer">
                  <Camera className="mr-1 h-4 w-4" /> Add photos
                </label>
              </Button>
              <input
                id="photos"
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => onFiles(e.target.files)}
              />
              <span className="text-xs text-muted-foreground">
                Stored on your device only in this demo.
              </span>
            </div>
            {photos.length > 0 && (
              <div className="mt-2 flex gap-2">
                {photos.map((p, i) => (
                  <div key={i} className="relative">
                    <img
                      src={p}
                      alt={`Progress photo ${i + 1}`}
                      className="h-24 w-20 border border-border object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute -right-2 -top-2 flex h-11 w-11 items-center justify-center border border-border bg-background"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes for your coach</Label>
            <Textarea
              id="notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <Button type="submit" className="h-11 w-full font-bold" disabled={!weight}>
            Submit check-in
          </Button>
        </form>

        <div className="space-y-4">
          <div className="border border-border bg-card p-5">
            <p className="dp-kicker">Weight trend</p>
            {chart.length < 2 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Two check-ins and the trend line appears. One data point is noise.
              </p>
            ) : (
              <div className="mt-3">
                <React.Suspense
                  fallback={
                    <div
                      className="h-48 animate-pulse border border-border bg-surface/40"
                      role="status"
                      aria-label="Loading weight trend"
                    />
                  }
                >
                  <WeightChart data={chart} />
                </React.Suspense>
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="mt-8">
        <p className="dp-kicker">History</p>
        {c.checkins.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="No check-ins yet"
              body="Submit your first check-in above to start the record."
            />
          </div>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {c.checkins.map((ci) => (
              <li key={ci.id} className="border border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <p className="dp-display text-lg font-black">{ci.weight} kg</p>
                  <Badge variant={ci.reviewed ? "secondary" : "outline"}>
                    {ci.reviewed ? "Reviewed" : "Awaiting review"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{ci.date}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {(["energy", "hunger", "recovery"] as const).map((k) => (
                    <div key={k} className="border border-border p-2">
                      <p className="dp-kicker">{k}</p>
                      <p className="dp-display text-base font-black">{ci[k]}/10</p>
                    </div>
                  ))}
                </div>
                {ci.notes && <p className="mt-3 text-xs text-muted-foreground">{ci.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
