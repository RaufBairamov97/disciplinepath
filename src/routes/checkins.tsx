import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Camera, PenLine, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { AppShell, EmptyState, LoadingScreen, useDPGate } from "@/components/dp/app-shell";

import { CoachNotesCard } from "@/components/dp/coach-notes-card";
import { CoachingLocked, SampleRows } from "@/components/dp/coaching-locked";
import {
  ChoiceRow,
  MAIN_BUTTON,
  PLAIN_TEXTAREA,
  SOFT_BUTTON,
  Stepper,
} from "@/components/dp/plain";
import { useAuth } from "@/lib/auth-context";
import { useCheckIns, useCoachingAccess, useSendCheckIn } from "@/lib/coaching";
import { useDP, todayKey, uid } from "@/lib/dp-store";
import { checkInInputSchema, firstIssue, isSafeImageDataUrl } from "@/lib/dp-validation";
import { RATINGS, ratingLabel } from "@/lib/ratings";
import { formatWeight, kgToLb, lbToKg } from "@/lib/units";
import { cn } from "@/lib/utils";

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
          "Send your weight, energy, hunger and recovery, and get an answer from your coach.",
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
  // The demo has no account, so its check-ins stay on the device.
  const { isAuthenticated, user } = useAuth();
  const userId = isAuthenticated ? user?.id : null;
  const access = useCoachingAccess();
  const shared = useCheckIns(userId);
  const sendCheckIn = useSendCheckIn(userId);

  const [weight, setWeight] = React.useState("");
  const [energy, setEnergy] = React.useState<number | null>(null);
  const [hunger, setHunger] = React.useState<number | null>(null);
  const [recovery, setRecovery] = React.useState<number | null>(null);
  const [notes, setNotes] = React.useState("");
  const [noteOpen, setNoteOpen] = React.useState(false);
  const [photos, setPhotos] = React.useState<string[]>([]);

  if (!ready || !allowed) return <LoadingScreen />;

  const c = state.client;
  const sharedIds = new Set((shared.data ?? []).map((ci) => ci.id));
  const history = [
    ...(shared.data ?? []).map((ci) => ({
      ...ci,
      date: ci.day,
      reply: ci.coach_reply,
      photos: ci.photoUrls,
      status: ci.reviewed_at ? "Reviewed" : "Awaiting review",
    })),
    // Anything only on this device: the demo, or check-ins from before they were shared.
    ...c.checkins
      .filter((ci) => !sharedIds.has(ci.id))
      .map((ci) => ({
        ...ci,
        reply: "",
        status: userId ? "On this device only" : ci.reviewed ? "Reviewed" : "Awaiting review",
      })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const chart = [...history]
    .reverse()
    .map((ci) => ({ date: ci.date.slice(5), weight: kgToLb(ci.weight) }));
  const lastWeight = kgToLb(history[0]?.weight ?? c.onboarding?.weight ?? 75);
  const locked = Boolean(userId) && access.data === false;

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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = checkInInputSchema.safeParse({
      weight: lbToKg(Number(weight)),
      energy: energy ?? 0,
      hunger: hunger ?? 0,
      recovery: recovery ?? 0,
      notes,
      photos,
    });
    if (!parsed.success) {
      toast.error(firstIssue(parsed.error, "Check your check-in values."));
      return;
    }
    const id = userId ? crypto.randomUUID() : uid();
    if (userId) {
      try {
        await sendCheckIn.mutateAsync({ id, day: todayKey(), ...parsed.data });
      } catch {
        toast.error("Your check-in was not sent.", {
          description: "Nothing was lost. Check your connection and try again.",
        });
        return;
      }
    }
    // Keeps the dashboard and progress charts up to date. Shared photos live
    // with the check-in, not on this device.
    addCheckIn({
      id,
      date: todayKey(),
      ...parsed.data,
      photos: userId ? [] : parsed.data.photos,
      reviewed: false,
    });
    setWeight("");
    setEnergy(null);
    setHunger(null);
    setRecovery(null);
    setNoteOpen(false);
    setNotes("");
    setPhotos([]);
    toast.success("Check-in submitted. Your coach reviews it next.");
  };

  return (
    <AppShell>
      <h1 className="dp-wide text-3xl">Check-in</h1>

      <div className="mt-6 grid gap-4 lg:grid-cols-2 lg:gap-12">
        {userId && access.isLoading ? (
          <p className="text-sm text-muted-foreground">Checking your plan…</p>
        ) : userId && access.isError ? (
          <p className="text-sm text-muted-foreground">
            Your plan could not be checked. Refresh the page to try again.
          </p>
        ) : locked ? (
          <CoachingLocked feature="Weekly check-ins">
            <SampleRows
              rows={[
                "168.5 lb · Energy High · Hunger OK · Recovery OK",
                "Slept badly on Tuesday, legs were heavy but every set got done.",
                "Coach: Good week. We add one set to your squats from Monday.",
                "3 progress photos",
              ]}
            />
          </CoachingLocked>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="space-y-6">
            <Stepper
              id="weight"
              label="Weight"
              unit="lb"
              value={weight}
              onChange={setWeight}
              start={lastWeight}
              step={0.5}
            />
            {(
              [
                ["Energy", energy, setEnergy],
                ["Hunger", hunger, setHunger],
                ["Recovery", recovery, setRecovery],
              ] as const
            ).map(([label, value, set]) => (
              <ChoiceRow
                key={label}
                label={label}
                options={RATINGS.map((r) => ({ value: r.score, label: r.label }))}
                value={value}
                onPick={set}
              />
            ))}

            <div className="grid grid-cols-2 gap-3">
              <label
                htmlFor="photos"
                className={cn(SOFT_BUTTON, "cursor-pointer gap-2 focus-within:outline-2")}
              >
                <Camera className="size-5" aria-hidden /> Photo
                <input
                  id="photos"
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => onFiles(e.target.files)}
                />
              </label>
              <button
                type="button"
                className={cn(SOFT_BUTTON, "gap-2")}
                aria-expanded={noteOpen}
                onClick={() => setNoteOpen((open) => !open)}
              >
                <PenLine className="size-5" aria-hidden /> Note
              </button>
            </div>
            {photos.length > 0 && (
              <div className="flex gap-3">
                {photos.map((p, i) => (
                  <div key={p} className="relative">
                    <img
                      src={p}
                      alt={`Progress photo ${i + 1}`}
                      className="h-28 w-24 rounded-2xl object-cover"
                    />
                    <button
                      type="button"
                      aria-label={`Remove photo ${i + 1}`}
                      onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute -right-3 -top-3 flex size-11 items-center justify-center"
                    >
                      <span className="flex size-7 items-center justify-center rounded-full bg-black text-gold">
                        <X className="size-4" />
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            )}
            {noteOpen && (
              <textarea
                id="notes"
                rows={3}
                maxLength={1000}
                aria-label="Note for your coach"
                placeholder="Anything your coach should know?"
                className={PLAIN_TEXTAREA}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            )}

            <button
              type="submit"
              className={MAIN_BUTTON}
              disabled={!weight || !energy || !hunger || !recovery || sendCheckIn.isPending}
            >
              {sendCheckIn.isPending ? "Sending…" : "Send"}
            </button>
          </form>
        )}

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
          {userId && access.data && <CoachNotesCard userId={userId} />}
        </div>
      </div>

      <section className="mt-8">
        <p className="dp-kicker">History</p>
        {shared.isError && (
          <p className="mt-3 text-sm text-muted-foreground">
            Your sent check-ins could not load. Refresh the page to try again.
          </p>
        )}
        {history.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="No check-ins yet"
              body="Submit your first check-in above to start the record."
            />
          </div>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {history.map((ci) => (
              <li key={ci.id} className="border border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <p className="dp-display text-lg font-black">{formatWeight(ci.weight)}</p>
                  <Badge variant={ci.status === "Reviewed" ? "secondary" : "outline"}>
                    {ci.status}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{ci.date}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {(["energy", "hunger", "recovery"] as const).map((k) => (
                    <div key={k} className="border border-border p-2">
                      <p className="dp-kicker">{k}</p>
                      <p className="dp-display text-base font-black">{ratingLabel(ci[k])}</p>
                    </div>
                  ))}
                </div>
                {ci.notes && (
                  <p translate="no" className="mt-3 text-xs text-muted-foreground">
                    {ci.notes}
                  </p>
                )}
                {ci.photos.length > 0 && (
                  <div className="mt-3 flex gap-2">
                    {ci.photos.map((src, i) => (
                      <img
                        key={src}
                        src={src}
                        alt={`Progress photo ${i + 1} from ${ci.date}`}
                        className="h-24 w-20 border border-border object-cover"
                      />
                    ))}
                  </div>
                )}
                {ci.reply && (
                  <p className="mt-3 whitespace-pre-line border-l-2 border-foreground pl-3 text-sm">
                    <span className="dp-kicker block">Coach</span>
                    <span translate="no">{ci.reply}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
