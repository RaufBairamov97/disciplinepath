/** One line on the settings page. */
import { ChevronRight } from "lucide-react";

export const ROW =
  "flex min-h-16 w-full items-center gap-3 py-3 text-left text-lg focus-visible:outline-2 focus-visible:outline-foreground";

export function Row({
  name,
  value,
  onClick,
}: {
  name: string;
  value: string | undefined;
  onClick?: () => void;
}) {
  const inside = (
    <>
      <span className="flex-1 font-bold">{name}</span>
      <span className="min-w-0 truncate text-muted-foreground">{value}</span>
    </>
  );
  return (
    <li className="border-b border-border">
      {onClick ? (
        <button type="button" className={ROW} onClick={onClick}>
          {inside}
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      ) : (
        <div className={ROW}>{inside}</div>
      )}
    </li>
  );
}
