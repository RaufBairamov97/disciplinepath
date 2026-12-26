/** Adding food that is not in the plan: pick a common one, or type your own. */
import * as React from "react";
import { Plus } from "lucide-react";
import { EditDialog } from "@/components/dp/plan-parts";
import { PlainField } from "@/components/dp/plain";
import type { Allergies } from "@/lib/allergies";
import type { FoodEntry } from "@/lib/dp-types";
import { QUICK_ADD_GROUPS } from "@/lib/quick-foods";
import { inMyLanguage } from "@/lib/translate-text";

type NewFood = Pick<FoodEntry, "name" | "kcal" | "protein" | "carbs" | "fat">;

const COMMON = QUICK_ADD_GROUPS.flatMap((group) => group.items);
const digits = (text: string) => text.replace(/[^0-9]/g, "").slice(0, 4);

export function AddFood({
  allergies,
  onAdd,
  onClose,
}: {
  allergies: Allergies;
  onAdd: (food: NewFood) => void;
  onClose: () => void;
}) {
  const [name, setName] = React.useState("");
  const [kcal, setKcal] = React.useState("");
  const [grams, setGrams] = React.useState({ protein: "", carbs: "", fat: "" });

  const search = name.trim().toLowerCase();
  const found = COMMON.filter(
    (food) =>
      [food.name, inMyLanguage(food.name)].some((n) => n.toLowerCase().includes(search)) &&
      !allergies.blocks(food.name),
  ).slice(0, 6);
  const risky = search.length > 2 && allergies.blocks(name);

  return (
    <EditDialog
      title="What did you eat?"
      description="Type it, then pick it from the list or add your own numbers."
      problem={
        risky ? `Careful: you said you are allergic to ${allergies.names.join(", ")}.` : null
      }
      canSave={Boolean(name.trim() && Number(kcal) > 0)}
      onClose={onClose}
      onSave={() =>
        onAdd({
          name: name.trim(),
          kcal: Number(kcal),
          protein: Number(grams.protein),
          carbs: Number(grams.carbs),
          fat: Number(grams.fat),
        })
      }
    >
      <PlainField
        id="food-name"
        label="Food"
        autoComplete="off"
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {found.length > 0 && (
        <ul>
          {found.map((food) => (
            <li key={food.name}>
              <button
                type="button"
                onClick={() => onAdd(food)}
                className="flex min-h-14 w-full items-center gap-3 border-b border-neutral-200 py-2 text-left hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-black"
              >
                <span className="min-w-0 flex-1 font-semibold">{food.name}</span>
                <span className="text-neutral-600">{food.kcal} cal</span>
                <Plus className="size-5 shrink-0" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <PlainField
        id="food-calories"
        label="Calories"
        inputMode="numeric"
        autoComplete="off"
        value={kcal}
        onChange={(e) => setKcal(digits(e.target.value))}
      />
      <div className="grid grid-cols-3 gap-2">
        {(["protein", "carbs", "fat"] as const).map((key) => (
          <PlainField
            key={key}
            id={`food-${key}`}
            label={`${key.charAt(0).toUpperCase()}${key.slice(1)}, g`}
            inputMode="numeric"
            autoComplete="off"
            value={grams[key]}
            onChange={(e) => setGrams((g) => ({ ...g, [key]: digits(e.target.value) }))}
          />
        ))}
      </div>
    </EditDialog>
  );
}
