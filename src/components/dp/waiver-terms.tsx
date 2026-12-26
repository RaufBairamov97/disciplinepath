import * as React from "react";
import { MAIN_BUTTON, Tick } from "@/components/dp/plain";
import { WAIVER_VERSION } from "@/lib/dp-types";
import { dateLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** The words people agree to. Change WAIVER_VERSION when they change. */
export function WaiverText({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-5 text-neutral-700", className)} translate="no">
      <Section title="Training can hurt you">
        Physical training carries inherent risk of injury, including muscle strain, joint injury and
        cardiovascular events. By signing, you confirm you understand and voluntarily accept those
        risks.
      </Section>
      <Section title="You are fit to train">
        You confirm you believe you are fit to train, or that you have obtained clearance from a
        licensed physician. You agree that the health and medical history you submitted to DP is
        complete and truthful, including injuries, joint issues, fractures, asthma and medication.
      </Section>
      <Section title="We are not doctors">
        DP programming, macro targets and supplement schedules are educational guidance only. They
        do not constitute medical diagnosis, treatment or prescription. Consult a physician before
        changing medication or supplementation.
      </Section>
      <Section title="Stop if something is wrong">
        You agree to stop immediately and seek medical attention if you experience chest pain,
        dizziness, breathlessness beyond normal exertion, sharp joint pain or any symptom that
        concerns you.
      </Section>
      <Section title="Training in person">
        In-person sessions can be shared with one other client. You agree to arrive fit to train,
        follow your coach&apos;s safety instructions, use equipment only as shown and tell your
        coach right away about any pain, injury or change in your health.
      </Section>
      <Section title="Your part and ours">
        You take responsibility for how you apply DP guidance. Nothing in this document limits any
        right you have that cannot be limited under the law that applies to you, and DP does not
        exclude liability for gross negligence or wilful misconduct. Local law may vary — review
        this document with your own legal adviser before relying on it commercially.
      </Section>
      <Section title="Your information">
        Your health history, check-in weights, ratings and progress photos are used solely to coach
        you. If your plan includes coaching, your DP coach can read them once you have agreed to
        share them. You can export or erase them at any time from the Privacy &amp; data screen.
      </Section>
      <Section title="Do the work">
        DP works only if you work. You accept that results depend on adherence to training,
        nutrition, sleep and check-in commitments.
      </Section>
      <p className="text-sm text-neutral-600">
        Version {WAIVER_VERSION}. We keep a dated copy of what you sign, even if you erase your
        data.
      </p>
    </div>
  );
}

/** The full terms. People read them, tick all three and go back to sign. */
export function WaiverTerms({ onAgree }: { onAgree: () => void }) {
  const [read, setRead] = React.useState(false);
  const [healthy, setHealthy] = React.useState(false);
  const [adult, setAdult] = React.useState(false);

  return (
    <>
      <h1 className="dp-wide mt-6 text-3xl xl:text-4xl">What you agree to</h1>
      {dateLocale() && (
        <p className="mt-4 rounded-2xl bg-neutral-100 p-4 font-semibold">
          This text is in English because it is the one you sign.
        </p>
      )}
      <WaiverText className="mt-6" />

      <div className="mt-6 border-t border-neutral-200 pt-4">
        <Tick checked={read} onChange={setRead}>
          I read this and I agree
        </Tick>
        <Tick checked={healthy} onChange={setHealthy}>
          My health answers are true
        </Tick>
        <Tick checked={adult} onChange={setAdult}>
          I&apos;m 18 or older
        </Tick>
      </div>
      <button
        type="button"
        className={`${MAIN_BUTTON} mt-6 shrink-0`}
        disabled={!read || !healthy || !adult}
        onClick={onAgree}
      >
        I agree
      </button>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-black">{title}</h2>
      <p className="mt-1">{children}</p>
    </section>
  );
}
