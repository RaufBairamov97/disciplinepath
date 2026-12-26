/** Deletes the whole account, now or when the paid month is over. */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useLeaveClients } from "@/components/dp/coach-handover";
import { useRoster } from "@/components/dp/coach-sessions";
import { ChoiceRow, MAIN_BUTTON, SOFT_BUTTON } from "@/components/dp/plain";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBilling } from "@/hooks/use-billing";
import { apiClient } from "@/lib/api/client";
import { useDP } from "@/lib/dp-store";
import { dateLocale } from "@/lib/i18n";

const PATH = "/v1/users/account";
const WORD = "DELETE";
const CARD = "rounded-3xl bg-muted p-6 lg:col-span-2";
type When = "later" | "now";
type Deletion = { after: string; endedPlan: boolean };

const day = (iso: string) =>
  new Date(iso).toLocaleDateString(dateLocale(), { month: "long", day: "numeric" });

export function DeleteAccount() {
  const { user } = useDP().state;
  if (!user || user.provider === "demo") return null;
  return user.role === "coach" ? <DeleteCoach userId={user.id} /> : <DeleteClient />;
}

function DeleteClient() {
  const queryClient = useQueryClient();
  const billing = useBilling().data;
  const pending = useQuery({
    queryKey: ["my", "deletion"],
    queryFn: async () =>
      (await apiClient.get<{ data: { deletion: Deletion | null } }>(PATH)).data.deletion,
  });
  const keep = useMutation({
    mutationFn: () => apiClient.patch(PATH, {}),
    onSuccess: () => {
      toast.success("Your account stays.");
      return queryClient.invalidateQueries({ queryKey: ["my"] });
    },
    onError: () => toast.error("That did not work. Please try again."),
  });

  if (pending.data) {
    const date = day(pending.data.after);
    return (
      <section className={CARD}>
        <h2 className="text-lg font-bold">{`Your account is deleted after ${date}`}</h2>
        <p className="mt-2 text-muted-foreground">
          Until then everything works, and your card is not charged again.
        </p>
        <button
          type="button"
          className={`${MAIN_BUTTON} mt-4`}
          disabled={keep.isPending}
          onClick={() => keep.mutate()}
        >
          Keep my account
        </button>
        {pending.data.endedPlan && (
          <p className="mt-3 text-muted-foreground">
            {`If you keep it, your plan goes on and your card is charged on ${date}.`}
          </p>
        )}
        <div className="mt-3">
          <DeleteDialog button="Delete it now" paidUntil={null} losesDays />
        </div>
      </section>
    );
  }

  const paid = billing?.status === "active" || billing?.status === "trialing";
  return (
    <section className={CARD}>
      <h2 className="text-lg font-bold">Delete my account</h2>
      <p className="mt-2 text-muted-foreground">Ends your plan and deletes everything.</p>
      <div className="mt-4">
        <DeleteDialog
          button="Delete my account"
          paidUntil={paid ? billing.periodEnd : null}
          losesDays={billing?.status !== "none"}
        />
      </div>
    </section>
  );
}

/** A coach first passes their clients on. */
function DeleteCoach({ userId }: { userId: string }) {
  const roster = useRoster(userId);
  const leave = useLeaveClients();
  if (!roster.data) return null;
  const count = roster.data.length;
  const allLeft = roster.data.every((client) => client.waitingForCoach);
  return (
    <section className={CARD}>
      <h2 className="text-lg font-bold">Delete my account</h2>
      {count === 0 ? (
        <>
          <p className="mt-2 text-muted-foreground">You have no clients, so you can leave.</p>
          <div className="mt-4">
            <DeleteDialog button="Delete my account" paidUntil={null} losesDays={false} coach />
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-muted-foreground">
            {allLeft
              ? "Waiting for another coach to pick up your clients. Then you can delete your account."
              : "Another coach has to pick up your clients first, so they can finish what they paid for."}
          </p>
          <p className="mt-2 font-semibold">
            {count === 1 ? "1 client is still with you" : `${count} clients are still with you`}
          </p>
          <button
            type="button"
            className={`${SOFT_BUTTON} mt-4 bg-background`}
            disabled={leave.isPending}
            onClick={() => leave.mutate({ open: !allLeft })}
          >
            {allLeft ? "Keep my clients" : "Leave my clients for another coach"}
          </button>
        </>
      )}
    </section>
  );
}

function DeleteDialog({
  button,
  paidUntil,
  losesDays,
  coach = false,
}: {
  button: string;
  /** When there is paid time left to finish. */
  paidUntil: string | null;
  losesDays: boolean;
  coach?: boolean;
}) {
  const { eraseAllData } = useDP();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [picked, setPicked] = React.useState<When>("later");
  const [busy, setBusy] = React.useState(false);
  const when: When = paidUntil ? picked : "now";
  const sure = typed.trim().toUpperCase() === WORD;

  const remove = async () => {
    if (!sure || busy) return;
    setBusy(true);
    try {
      await apiClient.delete(PATH, { body: { confirm: WORD, when } });
    } catch {
      toast.error("Your account was not deleted. Please try again.");
      setBusy(false);
      return;
    }
    if (when === "later") {
      setOpen(false);
      setBusy(false);
      toast.success("Saved. You can still change your mind.");
      void queryClient.invalidateQueries({ queryKey: ["my"] });
      return;
    }
    // Leave first: this page sends people who are logged out to the login page.
    await navigate({ to: "/" });
    eraseAllData();
    toast.success("Your account was deleted.");
  };

  return (
    <>
      <button
        type="button"
        className={`${SOFT_BUTTON} bg-background`}
        onClick={() => {
          setTyped("");
          setPicked("later");
          setOpen(true);
        }}
      >
        {button}
      </button>
      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl bg-white p-6 text-black">
          <DialogHeader className="text-left">
            <DialogTitle className="text-2xl font-bold">Delete my account</DialogTitle>
            <DialogDescription className="text-base text-neutral-600">
              {when === "later" ? "You can change your mind until then." : "This cannot be undone."}
            </DialogDescription>
          </DialogHeader>
          {paidUntil && (
            <ChoiceRow
              label="When?"
              columns={2}
              options={[
                { value: "later" as const, label: `After ${day(paidUntil)}` },
                { value: "now" as const, label: "Today" },
              ]}
              value={picked}
              onPick={setPicked}
            />
          )}
          {when === "later" ? (
            <p className="rounded-2xl bg-black p-4 font-semibold text-gold">
              Finish the time you paid for. Your card is not charged again.
            </p>
          ) : (
            losesDays && (
              <p className="rounded-2xl bg-black p-4 font-semibold text-gold">
                Your plan ends today and your card is not charged again. Days you already paid for
                are not paid back.
              </p>
            )
          )}
          {coach ? (
            <p className="text-lg">
              Your account, your hours and your chats with clients are deleted.
            </p>
          ) : (
            <ul className="list-disc space-y-2 pl-5 text-lg">
              <li>Your workouts, meals, check-ins, photos and messages are deleted.</li>
              {when === "now" && <li>Your booked sessions are cancelled.</li>}
              <li>Your signed form and payment records are kept as proof.</li>
            </ul>
          )}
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
              {busy ? "One moment…" : when === "later" ? "Delete it then" : "Delete forever"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
