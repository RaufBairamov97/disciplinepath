/** Phone notifications on the settings page. */
import * as React from "react";
import { toast } from "sonner";
import { MAIN_BUTTON, SOFT_BUTTON } from "@/components/dp/plain";
import { Row } from "@/components/dp/settings-row";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDP } from "@/lib/dp-store";
import { keepPush, pushState, turnOffPush, turnOnPush, type PushState } from "@/lib/push-client";

const WHAT = {
  client: [
    "Your workout, on training days",
    "Messages from your coach",
    "Answers to your bookings",
  ],
  coach: ["Messages from your clients", "New booking requests", "Cancelled sessions"],
};

export function Notifications() {
  const { state } = useDP();
  const [status, setStatus] = React.useState<PushState | null>(null);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    pushState().then(setStatus, () => setStatus("unsupported"));
  }, []);

  const change = async () => {
    setBusy(true);
    try {
      if (status === "on") {
        await turnOffPush();
        setStatus("off");
        toast.success("Notifications are off.");
      } else {
        const next = await turnOnPush();
        setStatus(next);
        if (next === "on") toast.success("Notifications are on.");
      }
      setOpen(false);
    } catch {
      toast.error("That did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (status === null) return null;
  return (
    <>
      <Row
        name="Notifications"
        value={status === "on" ? "On" : "Off"}
        onClick={() => setOpen(true)}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-3xl bg-white p-6 text-black">
          <DialogHeader className="text-left">
            <DialogTitle className="text-2xl font-bold">Notifications</DialogTitle>
            <DialogDescription className="text-base text-neutral-600">
              {status === "add-to-home-screen"
                ? "On iPhone, put the app on your home screen first."
                : "On this phone or computer you get:"}
            </DialogDescription>
          </DialogHeader>
          {status === "add-to-home-screen" ? (
            <ol className="list-decimal space-y-3 pl-5 text-lg">
              <li>Open this page in Safari and tap Share.</li>
              <li>Tap Add to Home Screen.</li>
              <li>Open the app from there and log in.</li>
              <li>Come back to Settings and turn notifications on.</li>
            </ol>
          ) : (
            <ul className="space-y-2 text-lg font-semibold">
              {WHAT[state.user?.role === "coach" ? "coach" : "client"].map((what) => (
                <li key={what}>{what}</li>
              ))}
            </ul>
          )}
          {status === "blocked" && (
            <p className="rounded-2xl bg-black p-4 font-semibold text-gold">
              This browser blocks them. Allow notifications for this site in its settings, then come
              back.
            </p>
          )}
          {status === "unsupported" && (
            <p className="rounded-2xl bg-black p-4 font-semibold text-gold">
              This browser can't show notifications. Try Chrome or Safari.
            </p>
          )}
          {(status === "on" || status === "off") && (
            <button
              type="button"
              className={status === "on" ? SOFT_BUTTON : MAIN_BUTTON}
              disabled={busy}
              onClick={() => void change()}
            >
              {busy ? "One moment…" : status === "on" ? "Turn off" : "Turn on"}
            </button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PushSync() {
  const { state } = useDP();
  const person = state.user && state.user.provider !== "demo" ? state.user.id : null;
  React.useEffect(() => {
    if (person)
      keepPush().catch(() => {
        /* Tried again on the next visit. */
      });
  }, [person]);
  return null;
}
