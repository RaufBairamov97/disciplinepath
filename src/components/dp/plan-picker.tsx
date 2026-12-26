import { Choice } from "@/components/dp/plain";
import { PLANS } from "@/lib/plans";
import { cn } from "@/lib/utils";

/** The four monthly plans. */
export function PlanPicker({
  amount,
  onPick,
}: {
  amount: number;
  onPick: (amount: number) => void;
}) {
  return (
    <div className="grid gap-2.5">
      {PLANS.map((plan) => (
        <Choice
          key={plan.amount}
          active={plan.amount === amount}
          onClick={() => onPick(plan.amount)}
          className="grid grid-cols-[1fr_auto] gap-x-3 px-5 py-4 text-left"
        >
          <span className="text-lg">{plan.name}</span>
          <span className="text-lg">${plan.amount}</span>
          <span
            className={cn(
              "col-span-2 text-sm font-normal",
              plan.amount === amount ? "text-neutral-300" : "text-neutral-600",
            )}
          >
            {plan.body}
          </span>
        </Choice>
      ))}
    </div>
  );
}
