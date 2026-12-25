import * as React from "react";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SignaturePad } from "./signature-pad";
import { DPMark } from "./motivation";
import { WAIVER_VERSION, type Waiver } from "@/lib/dp-types";
import { isSafeSignature, nameSchema, firstIssue } from "@/lib/dp-validation";

type WaiverDraft = Omit<Waiver, "version" | "recordHash">;

export function WaiverModal({ onAccept }: { onAccept: (w: WaiverDraft) => void }) {
  const [agreed, setAgreed] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [signature, setSignature] = React.useState<string | null>(null);
  const [read, setRead] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const dialogRef = React.useRef<HTMLDivElement | null>(null);
  const headingRef = React.useRef<HTMLHeadingElement | null>(null);

  React.useEffect(() => {
    headingRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // Simple focus trap: Tab cycles inside the waiver, Escape cannot dismiss it.
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      return;
    }
    if (e.key !== "Tab") return;
    const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])',
    );
    if (!focusables || focusables.length === 0) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const canSubmit = agreed && fullName.trim().length > 1 && isSafeSignature(signature);

  const submit = () => {
    const parsed = nameSchema.safeParse(fullName);
    if (!parsed.success) {
      setError(firstIssue(parsed.error, "Enter your full legal name."));
      return;
    }
    if (!isSafeSignature(signature)) {
      setError("Add your signature before continuing.");
      return;
    }
    setError(null);
    onAccept({
      agreed: true,
      signature: signature as string,
      signedAt: new Date().toISOString(),
      fullName: parsed.data,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-stretch justify-center overflow-y-auto bg-background/98 p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="waiver-heading"
      onKeyDown={onKeyDown}
      ref={dialogRef}
    >
      <div className="dp-grain flex w-full max-w-3xl flex-col border border-border bg-card">
        <header className="flex items-center gap-3 border-b border-border px-4 py-4 sm:px-5">
          <DPMark />
          <div>
            <h1
              id="waiver-heading"
              ref={headingRef}
              tabIndex={-1}
              className="dp-display text-base font-black uppercase tracking-tight outline-none sm:text-lg"
            >
              Health disclaimer &amp; liability waiver
            </h1>
            <p className="text-xs text-muted-foreground">
              Version {WAIVER_VERSION} · required before DP coaching access.
            </p>
          </div>
        </header>

        <div className="border-b border-border bg-surface/60 px-4 py-3 sm:px-5">
          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-foreground" aria-hidden />
            <p>
              This is a training and nutrition service, not medical care. If anything here conflicts
              with advice from your doctor, follow your doctor.
            </p>
          </div>
        </div>

        <ScrollArea
          className="h-[38vh] px-4 py-4 sm:h-[42vh] sm:px-5"
          onScrollCapture={(e) => {
            const el = e.currentTarget.querySelector("[data-radix-scroll-area-viewport]");
            if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setRead(true);
          }}
        >
          <div className="space-y-4 pr-4 text-sm leading-relaxed text-muted-foreground">
            <Section title="1. Assumption of risk">
              Physical training carries inherent risk of injury, including muscle strain, joint
              injury and cardiovascular events. By signing, you confirm you understand and
              voluntarily accept those risks.
            </Section>
            <Section title="2. Medical clearance">
              You confirm you believe you are fit to train, or that you have obtained clearance from
              a licensed physician. You agree that the health and medical history you submitted to
              DP is complete and truthful, including injuries, joint issues, fractures, asthma and
              medication.
            </Section>
            <Section title="3. Not medical advice">
              DP programming, macro targets and supplement schedules are educational guidance only.
              They do not constitute medical diagnosis, treatment or prescription. Consult a
              physician before changing medication or supplementation.
            </Section>
            <Section title="4. Stop and seek help">
              You agree to stop immediately and seek medical attention if you experience chest pain,
              dizziness, breathlessness beyond normal exertion, sharp joint pain or any symptom that
              concerns you.
            </Section>
            <Section title="5. Responsibility and limits">
              You take responsibility for how you apply DP guidance. Nothing in this document limits
              any right you have that cannot be limited under the law that applies to you, and DP
              does not exclude liability for gross negligence or wilful misconduct. Local law may
              vary — review this document with your own legal adviser before relying on it
              commercially.
            </Section>
            <Section title="6. Data, health information and photos">
              Your health history, check-in weights, ratings and progress photos are used solely to
              coach you. If your plan includes coaching, your DP coach can read them once you have
              agreed to share them. You can export or erase them at any time from the Privacy &amp;
              data screen.
            </Section>
            <Section title="7. Discipline clause">
              DP works only if you work. You accept that results depend on adherence to training,
              nutrition, sleep and check-in commitments.
            </Section>
            <p className="border-t border-border pt-4 text-xs">
              You have reached the end of the waiver. Sign below to continue. A timestamped,
              versioned copy of this consent is written to your immutable DP audit record.
            </p>
          </div>
        </ScrollArea>

        <div className="space-y-4 border-t border-border px-4 py-4 sm:px-5">
          <div className="space-y-2">
            <Label htmlFor="waiver-name">Full legal name</Label>
            <Input
              id="waiver-name"
              className="h-11"
              value={fullName}
              maxLength={80}
              autoComplete="name"
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Type your full name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="waiver-signature">E-signature</Label>
            <SignaturePad onChange={setSignature} typedName={fullName} />
          </div>

          <label className="flex cursor-pointer items-start gap-3 border border-border bg-surface/50 p-3">
            <Checkbox
              checked={agreed}
              onCheckedChange={(v) => setAgreed(v === true)}
              aria-label="I agree to the health disclaimer and liability waiver"
              className="mt-0.5 h-5 w-5"
            />
            <span className="text-sm text-foreground">
              I have read and understood the health disclaimer and liability waiver in full, my
              medical history is accurate, and I agree to be bound by these terms.
            </span>
          </label>

          {!read && (
            <p className="text-xs text-muted-foreground">
              Tip: scroll the waiver to the end so you know exactly what you are signing.
            </p>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-foreground">
              {error}
            </p>
          )}

          <Button
            className="h-12 w-full text-base font-bold"
            disabled={!canSubmit}
            onClick={submit}
          >
            {canSubmit ? "Sign & continue" : "Name, signature and agreement required"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="dp-display text-sm font-bold uppercase tracking-wide text-foreground">
        {title}
      </h3>
      <p className="mt-1">{children}</p>
    </div>
  );
}
