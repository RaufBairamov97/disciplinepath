/** Deletes the whole account and ends the plan. Only clients see it. */
import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { MAIN_BUTTON, SOFT_BUTTON } from "@/components/dp/plain";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiClient } from "@/lib/api/client";
import { useDP } from "@/lib/dp-store";

const WORD = "DELETE";

export function DeleteAccount({ stillPays }: { stillPays: boolean }) {
  const { state, eraseAllData } = useDP();
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const sure = typed.trim().toUpperCase() === WORD;

  if (!state.user || state.user.role !== "client" || state.user.provider === "demo") return null;

  const remove = async () => {
    if (!sure || busy) return;
    setBusy(true);
    try {
      await apiClient.delete("/v1/users/account", { body: { confirm: WORD } });
    } catch {
      toast.error("Your account was not deleted. Please try again.");
      setBusy(false);
      return;
    }
    // Leave first: this page sends people who are logged out to the login page.
    await navigate({ to: "/" });
    eraseAllData();
    toast.success("Your account was deleted.");
  };

  return (
    <section className="rounded-3xl bg-muted p-6 lg:col-span-2">
      <h2 className="text-lg font-bold">Delete my account</h2>
      <p className="mt-2 text-muted-foreground">Ends your plan and deletes everything.</p>
      <button
        type="button"
        className={`${SOFT_BUTTON} mt-4 bg-background`}
        onClick={() => {
          setTyped("");
          setOpen(true);
        }}
      >
        Delete my account
      </button>

      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl bg-white p-6 text-black">
          <DialogHeader className="text-left">
            <DialogTitle className="text-2xl font-bold">Delete my account</DialogTitle>
            <DialogDescription className="text-base text-neutral-600">
              This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {stillPays && (
            <p className="rounded-2xl bg-black p-4 font-semibold text-gold">
              Your plan ends today and your card is not charged again. Days you already paid for are
              not paid back.
            </p>
          )}
          <ul className="list-disc space-y-2 pl-5 text-lg">
            <li>Your workouts, meals, check-ins, photos and messages are deleted.</li>
            <li>Your booked sessions are cancelled.</li>
            <li>Your signed form and payment records are kept as proof.</li>
          </ul>
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void remove();
            }}
          >
            <label className="block font-semibold">
              Type DELETE to confirm
              <input
                className="mt-2 h-14 w-full rounded-2xl bg-neutral-100 px-4 text-lg"
                value={typed}
                maxLength={10}
                autoComplete="off"
                autoCapitalize="characters"
                onChange={(e) => setTyped(e.target.value)}
              />
            </label>
            <button type="submit" className={MAIN_BUTTON} disabled={!sure || busy}>
              {busy ? "Deleting…" : "Delete forever"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
