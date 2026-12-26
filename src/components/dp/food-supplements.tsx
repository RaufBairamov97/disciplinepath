/** Supplements the client takes, with one tap a day. */
import * as React from "react";
import { Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EditDialog } from "@/components/dp/plan-parts";
import { PlainField, SOFT_BUTTON } from "@/components/dp/plain";
import { DEFAULT_SUPPLEMENTS } from "@/lib/dp-demo";
import { todayKey, uid, useDP } from "@/lib/dp-store";
import { allergiesOf } from "@/lib/meal-plan";
import { cn } from "@/lib/utils";

export function FoodSupplements() {
  const { state, toggleSupplement, addSupplement, removeSupplement, update } = useDP();
  const [adding, setAdding] = React.useState(false);
  const { supplements, onboarding } = state.client;
  const today = todayKey();
  const takesMedication = !/^\s*(no(ne)?)?\s*$/i.test(onboarding?.medication ?? "");

  const loadCommon = () => {
    const allergies = allergiesOf(onboarding);
    const safe = DEFAULT_SUPPLEMENTS.filter((s) => !allergies.unclear && !allergies.blocks(s.name));
    if (safe.length === 0) {
      toast.error("We can't check these for your allergies. Ask your doctor first.");
      return;
    }
    update((c) => ({ ...c, supplements: safe.map((s) => ({ ...s })) }));
  };

  return (
    <div>
      <p
        className={cn(
          takesMedication
            ? "rounded-2xl bg-black p-4 font-semibold text-gold"
            : "text-muted-foreground",
        )}
      >
        {takesMedication
          ? "You take medication. Ask your doctor or pharmacist before you take any of these."
          : "You don't need these to make progress. Ask your doctor before you start one."}
      </p>

      <ul className="mt-2">
        {supplements.map((s) => {
          const taken = s.takenDates.includes(today);
          return (
            <li key={s.id} className="flex items-center gap-3 border-b border-border py-4">
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold leading-tight">{s.name}</p>
                <p className="mt-0.5 text-muted-foreground">
                  {s.dose}, {s.time.charAt(0).toLowerCase() + s.time.slice(1)}
                </p>
                {s.note && <p className="mt-0.5 text-muted-foreground">{s.note}</p>}
              </div>
              <button
                type="button"
                aria-label={`Remove ${s.name}`}
                onClick={() => removeSupplement(s.id)}
                className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted"
              >
                <Trash2 className="size-5" />
              </button>
              <button
                type="button"
                aria-pressed={taken}
                aria-label={`${s.name} taken today`}
                onClick={() => toggleSupplement(s.id, today)}
                className={cn(
                  "flex size-14 shrink-0 items-center justify-center rounded-2xl",
                  taken ? "bg-black text-gold" : "bg-muted text-muted-foreground",
                )}
              >
                <Check className="size-6" />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <button type="button" className={SOFT_BUTTON} onClick={() => setAdding(true)}>
          Add one
        </button>
        {supplements.length === 0 && (
          <button type="button" className={SOFT_BUTTON} onClick={loadCommon}>
            Show common ones
          </button>
        )}
      </div>

      {adding && (
        <AddSupplement
          onClose={() => setAdding(false)}
          onAdd={(s) => {
            addSupplement({ id: uid(), custom: true, ...s });
            setAdding(false);
          }}
        />
      )}
    </div>
  );
}

function AddSupplement({
  onAdd,
  onClose,
}: {
  onAdd: (s: { name: string; dose: string; time: string; note: string }) => void;
  onClose: () => void;
}) {
  const [name, setName] = React.useState("");
  const [dose, setDose] = React.useState("");
  const [time, setTime] = React.useState("");
  return (
    <EditDialog
      title="Add a supplement"
      description="Take what the label or your doctor says, not more."
      canSave={Boolean(name.trim())}
      onClose={onClose}
      onSave={() =>
        onAdd({
          name: name.trim(),
          dose: dose.trim() || "As on the label",
          time: time.trim() || "Any time",
          note: "",
        })
      }
    >
      <PlainField
        id="supplement-name"
        label="Name"
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <PlainField
        id="supplement-dose"
        label="How much (optional)"
        maxLength={40}
        value={dose}
        onChange={(e) => setDose(e.target.value)}
      />
      <PlainField
        id="supplement-time"
        label="When (optional)"
        placeholder="Morning"
        maxLength={40}
        value={time}
        onChange={(e) => setTime(e.target.value)}
      />
    </EditDialog>
  );
}
