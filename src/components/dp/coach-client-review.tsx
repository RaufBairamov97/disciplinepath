/** On a client's page: their health answers, signed form and weekly check-ins. */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, FileText, HeartPulse } from "lucide-react";
import { toast } from "sonner";
import { FILE_ROW, Folder } from "@/components/dp/folder";
import { MAIN_BUTTON, PLAIN_TEXTAREA } from "@/components/dp/plain";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useCheckIns, useReviewCheckIn, type SharedCheckIn } from "@/lib/coaching";
import { supabase } from "@/integrations/supabase/client";
import { WaiverText } from "@/components/dp/waiver-terms";
import { WAIVER_VERSION } from "@/lib/dp-types";
import { fetchWaiver } from "@/lib/dp-waivers";
import { ratingLabel } from "@/lib/ratings";
import { formatWeight } from "@/lib/units";
import { cn } from "@/lib/utils";
import { dateLocale } from "@/lib/i18n";

const said = (text: string) => (/^\s*(no(ne)?)?\s*$/i.test(text) ? "" : text.trim());

export function ClientHealth({ clientId }: { clientId: string }) {
  const health = useQuery({
    queryKey: ["coach", "health", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessments")
        .select(
          "injuries, joint_issues, fractures, asthma, medication, other_conditions, updated_at",
        )
        .eq("user_id", clientId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const h = health.data;
  const allergies = /^Allergies: (.+)$/m.exec(h?.other_conditions ?? "")?.[1] ?? "";
  const rows = h
    ? [
        { label: "Food allergies", value: allergies },
        { label: "Joints", value: h.joint_issues.join(", ") },
        { label: "Pain, in their words", value: said(h.injuries) },
        { label: "Broken bones", value: said(h.fractures) },
        { label: "Asthma", value: said(h.asthma) },
        { label: "Medication", value: said(h.medication) },
      ].filter((row) => row.value)
    : [];
  // The other answers come as "Training days: 4 days · Stress: Low".
  const answers = (h?.other_conditions ?? "")
    .replace(/^Allergies: .+$/m, "")
    .split("·")
    .map((text) => text.trim())
    .filter(Boolean);
  const problems = rows.map((row) =>
    row.label === "Joints" || row.label === "Food allergies"
      ? row.value
      : row.label.replace(", in their words", ""),
  );

  return (
    <Folder
      icon={HeartPulse}
      name="Health"
      marked={problems.length > 0}
      detail={
        health.isLoading
          ? "Loading…"
          : health.isError
            ? "It could not load. Refresh to try again."
            : !h
              ? "Not shared with you"
              : problems.join(", ") || "No problems"
      }
    >
      {health.isError ? (
        <p>It could not load. Check your internet and refresh.</p>
      ) : !h ? (
        <p>
          They have no coaching plan, or did not agree to share their answers. Ask them before you
          plan any training.
        </p>
      ) : (
        <>
          <dl className="space-y-3">
            {rows.map((row) => (
              <div key={row.label}>
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="whitespace-pre-line break-words font-semibold">{row.value}</dd>
              </div>
            ))}
          </dl>
          {answers.length > 0 && (
            <ul className="mt-5 space-y-1 border-t border-border pt-4">
              {answers.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-muted-foreground">
            Answered {new Date(h.updated_at).toLocaleDateString(dateLocale())}
          </p>
        </>
      )}
    </Folder>
  );
}

/** Proof that the client signed. Closed like a file until the coach opens it. */
export function ClientSignedForm({ clientId }: { clientId: string }) {
  const form = useQuery({
    queryKey: ["coach", "signed-form", clientId],
    queryFn: () => fetchWaiver(clientId),
  });
  const signed = form.data;
  if (!signed) {
    return (
      <section className={FILE_ROW}>
        <FileText className="h-8 w-8 shrink-0 text-muted-foreground" aria-hidden />
        <div>
          <h3 className="text-lg font-bold">Signed form</h3>
          <p className="text-muted-foreground">
            {form.isLoading
              ? "Loading…"
              : form.isError
                ? "It could not load. Refresh to try again."
                : "Not signed yet. Do not train them in person."}
          </p>
        </div>
      </section>
    );
  }
  const signedAt = new Date(signed.signedAt);
  return (
    <Dialog>
      <DialogTrigger className={cn(FILE_ROW, "cursor-pointer hover:bg-neutral-200")}>
        <FileText className="h-8 w-8 shrink-0" aria-hidden />
        <span className="flex-1">
          <span className="block text-lg font-bold">Signed form</span>
          <span className="block text-muted-foreground">
            Signed {signedAt.toLocaleDateString(dateLocale())}
          </span>
        </span>
        <span className="font-semibold">Open</span>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto bg-white p-6 text-black sm:p-10">
        <DialogTitle className="pr-6 text-2xl font-bold">Signed form</DialogTitle>
        <DialogDescription className="text-base text-neutral-600">
          Signed by {signed.fullName} on {signedAt.toLocaleString(dateLocale())}
        </DialogDescription>
        {signed.version === WAIVER_VERSION ? (
          <WaiverText />
        ) : (
          <p>They signed an older text, version {signed.version}.</p>
        )}
        <div className="border-t border-neutral-200 pt-4">
          <img
            src={signed.signature}
            alt={`Signature of ${signed.fullName}`}
            className="h-28 max-w-full object-contain object-left"
          />
          <p translate="no" className="font-semibold">
            {signed.fullName}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ClientCheckIns({ clientId, waiting }: { clientId: string; waiting: number }) {
  const checkIns = useCheckIns(clientId);
  const last = checkIns.data?.[0];
  return (
    <Folder
      icon={ClipboardCheck}
      name="Check-ins"
      marked={waiting > 0}
      detail={
        waiting > 0
          ? `${waiting} to answer`
          : checkIns.isLoading
            ? "Loading…"
            : last
              ? `Last one ${dayOf(last.day)}, ${formatWeight(last.weight)}`
              : "None yet"
      }
    >
      {checkIns.isError ? (
        <p>They could not load. Check your internet and refresh.</p>
      ) : !checkIns.data?.length ? (
        <p>They have not sent one yet.</p>
      ) : (
        <ul className="space-y-3">
          {checkIns.data.map((checkIn) => (
            <CheckInReview key={checkIn.id} checkIn={checkIn} clientId={clientId} />
          ))}
        </ul>
      )}
    </Folder>
  );
}

/** "2026-12-28" is a day, not a moment, so it is read in local time. */
const dayOf = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString(dateLocale(), { month: "long", day: "numeric" });

function CheckInReview({ checkIn, clientId }: { checkIn: SharedCheckIn; clientId: string }) {
  const review = useReviewCheckIn(clientId);
  const [reply, setReply] = React.useState("");

  return (
    <li className="rounded-2xl bg-background p-4">
      <p className="text-lg font-bold">
        {dayOf(checkIn.day)}, {formatWeight(checkIn.weight)}
      </p>
      <p className="mt-1 text-muted-foreground">
        Energy {ratingLabel(checkIn.energy)}, hunger {ratingLabel(checkIn.hunger)}, recovery{" "}
        {ratingLabel(checkIn.recovery)}
      </p>
      {checkIn.notes && (
        <p translate="no" className="mt-3 whitespace-pre-line break-words">
          {checkIn.notes}
        </p>
      )}
      {checkIn.photoUrls.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {checkIn.photoUrls.map((url, i) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              <img
                src={url}
                alt={`Progress photo ${i + 1} from ${checkIn.day}`}
                className="h-36 w-28 rounded-2xl object-cover"
              />
            </a>
          ))}
        </div>
      )}
      {checkIn.photoUrls.length < checkIn.photo_paths.length && (
        <p className="mt-2 text-xs text-muted-foreground">Some photos could not load.</p>
      )}
      {checkIn.reviewed_at ? (
        <p className="mt-3 whitespace-pre-line break-words text-muted-foreground">
          {checkIn.coach_reply ? `You: ${checkIn.coach_reply}` : "Seen"}
        </p>
      ) : (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            review.mutate(
              { id: checkIn.id, reply: reply.trim() },
              {
                onSuccess: () => toast.success(reply.trim() ? "Sent." : "Marked as seen."),
                onError: () => toast.error("It was not saved. Please try again."),
              },
            );
          }}
        >
          <textarea
            aria-label="Your answer"
            placeholder="Your answer (optional)"
            rows={2}
            maxLength={4000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            className={PLAIN_TEXTAREA}
          />
          <button type="submit" className={cn(MAIN_BUTTON, "min-h-14")} disabled={review.isPending}>
            {review.isPending ? "Saving…" : reply.trim() ? "Send" : "Mark as seen"}
          </button>
        </form>
      )}
    </li>
  );
}
