/** Coach console panels: a client's health answers and weekly check-ins. */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCheckIns, useReviewCheckIn, type SharedCheckIn } from "@/lib/coaching";
import { supabase } from "@/integrations/supabase/client";
import { fetchWaiver } from "@/lib/dp-waivers";
import { ratingLabel } from "@/lib/ratings";
import { formatWeight } from "@/lib/units";

export function ClientHealth({ clientId, clientName }: { clientId: string; clientName: string }) {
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
  const rows = h
    ? [
        {
          label: "Food allergies",
          value: /^Allergies: (.+)$/m.exec(h.other_conditions)?.[1] ?? "",
        },
        { label: "In their words", value: h.injuries },
        { label: "Joints", value: h.joint_issues.join(", ") },
        { label: "Broken bones", value: h.fractures },
        { label: "Asthma", value: h.asthma },
        { label: "Medication", value: h.medication },
        { label: "Answers", value: h.other_conditions },
      ]
    : [];

  return (
    <section className="border border-border bg-card p-5">
      <p className="flex items-center gap-2">
        <AlertTriangle className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        <span className="dp-kicker">Health · {clientName}</span>
      </p>
      {health.isLoading ? (
        <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
      ) : health.isError ? (
        <p className="mt-3 text-sm text-muted-foreground">Health answers could not load.</p>
      ) : !h ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Not shared with you. Either they have no coaching plan, or they have not agreed to share
          their health answers with a coach. Ask them before you plan any training.
        </p>
      ) : (
        <>
          <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            {rows.map((row) => (
              <div key={row.label}>
                <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {row.label}
                </dt>
                <dd className="mt-0.5 whitespace-pre-line break-words">
                  {row.value.trim() || "Nothing reported"}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Updated {new Date(h.updated_at).toLocaleDateString()}
          </p>
        </>
      )}
    </section>
  );
}

/** Proof that the client signed. */
export function ClientSignedForm({ clientId }: { clientId: string }) {
  const form = useQuery({
    queryKey: ["coach", "signed-form", clientId],
    queryFn: () => fetchWaiver(clientId),
  });
  return (
    <section className="rounded-3xl bg-muted p-5">
      <h3 className="text-lg font-bold">Signed form</h3>
      {form.isLoading ? (
        <p className="mt-2 text-muted-foreground">Loading…</p>
      ) : form.isError ? (
        <p className="mt-2 text-muted-foreground">It could not load. Refresh to try again.</p>
      ) : !form.data ? (
        <p className="mt-2 font-semibold">Not signed yet. Do not train them in person.</p>
      ) : (
        <>
          <p className="mt-1 text-muted-foreground">
            {form.data.fullName}, {new Date(form.data.signedAt).toLocaleString()}
          </p>
          <img
            src={form.data.signature}
            alt={`Signature of ${form.data.fullName}`}
            className="mt-3 h-24 max-w-full rounded-2xl bg-white object-contain p-2"
          />
          <p className="mt-2 text-xs text-muted-foreground">Text version {form.data.version}</p>
        </>
      )}
    </section>
  );
}

export function ClientCheckIns({ clientId, clientName }: { clientId: string; clientName: string }) {
  const checkIns = useCheckIns(clientId);
  return (
    <section className="border border-border bg-card p-5">
      <p className="dp-kicker">Weekly check-ins · {clientName}</p>
      {checkIns.isLoading ? (
        <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
      ) : checkIns.isError ? (
        <p className="mt-3 text-sm text-muted-foreground">Check-ins could not load.</p>
      ) : checkIns.data!.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No check-ins from this client yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {checkIns.data!.map((checkIn) => (
            <CheckInReview key={checkIn.id} checkIn={checkIn} clientId={clientId} />
          ))}
        </ul>
      )}
    </section>
  );
}

function CheckInReview({ checkIn, clientId }: { checkIn: SharedCheckIn; clientId: string }) {
  const review = useReviewCheckIn(clientId);
  const [reply, setReply] = React.useState("");
  const replyId = `reply-${checkIn.id}`;

  return (
    <li className="border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {checkIn.day} · {formatWeight(checkIn.weight)}
        </p>
        <Badge variant={checkIn.reviewed_at ? "secondary" : "default"}>
          {checkIn.reviewed_at ? "Reviewed" : "To review"}
        </Badge>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Energy {ratingLabel(checkIn.energy)} · Hunger {ratingLabel(checkIn.hunger)} · Recovery{" "}
        {ratingLabel(checkIn.recovery)}
      </p>
      {checkIn.notes && <p className="mt-3 whitespace-pre-line text-sm">{checkIn.notes}</p>}
      {checkIn.photoUrls.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {checkIn.photoUrls.map((url, i) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              <img
                src={url}
                alt={`Progress photo ${i + 1} from ${checkIn.day}`}
                className="h-32 w-24 border border-border object-cover"
              />
            </a>
          ))}
        </div>
      )}
      {checkIn.photoUrls.length < checkIn.photo_paths.length && (
        <p className="mt-2 text-xs text-muted-foreground">Some photos could not load.</p>
      )}
      {checkIn.reviewed_at ? (
        checkIn.coach_reply && (
          <p className="mt-3 whitespace-pre-line border-l-2 border-foreground pl-3 text-sm">
            {checkIn.coach_reply}
          </p>
        )
      ) : (
        <div className="mt-3 space-y-2">
          <Label htmlFor={replyId} className="text-xs">
            Reply (optional)
          </Label>
          <Textarea
            id={replyId}
            rows={2}
            maxLength={4000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
          />
          <Button
            size="sm"
            className="font-bold"
            disabled={review.isPending}
            onClick={() =>
              review.mutate(
                { id: checkIn.id, reply: reply.trim() },
                {
                  onSuccess: () => toast.success("Check-in reviewed."),
                  onError: () => toast.error("That did not save. Please try again."),
                },
              )
            }
          >
            {review.isPending ? "Saving…" : reply.trim() ? "Send reply" : "Mark as reviewed"}
          </Button>
        </div>
      )}
    </li>
  );
}
