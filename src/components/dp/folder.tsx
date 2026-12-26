/** A closed file on a page. It shows one line until someone opens it. */
import * as React from "react";
import { cn } from "@/lib/utils";

export const FILE_ROW =
  "flex w-full items-center gap-4 rounded-3xl bg-muted p-5 text-left focus-visible:outline-2 focus-visible:outline-foreground";

export function Folder({
  icon: Icon,
  name,
  detail,
  marked = false,
  children,
}: {
  icon: React.ElementType;
  name: string;
  detail: string;
  /** Something in it waits for an answer. */
  marked?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <section className="rounded-3xl bg-muted">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((now) => !now)}
        className={cn(FILE_ROW, "hover:bg-neutral-200")}
      >
        <Icon className="size-7 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold">{name}</span>
          <span className={cn("block", marked ? "font-semibold" : "text-muted-foreground")}>
            {detail}
          </span>
        </span>
        <span className="font-semibold">{open ? "Close" : "Open"}</span>
      </button>
      {open && <div className="px-5 pb-5">{children}</div>}
    </section>
  );
}
