/** Shared pieces of the page where a coach changes a client's plan. */
import * as React from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { MAIN_BUTTON } from "@/components/dp/plain";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const ICON_BUTTON =
  "flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-25";

/** One exercise or meal. Tap it to change it. */
export function EditRow({
  name,
  detail,
  warning,
  onOpen,
  onUp,
  onDown,
  onRemove,
}: {
  name: string;
  detail: string;
  warning?: string | null | undefined;
  onOpen: () => void;
  onUp?: (() => void) | undefined;
  onDown?: (() => void) | undefined;
  onRemove: () => void;
}) {
  return (
    <li className="flex items-center gap-1 border-b border-border py-2">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Change ${name}`}
        className="min-w-0 flex-1 rounded-xl py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground"
      >
        <span className="block text-lg font-bold leading-tight">{name}</span>
        <span className="mt-0.5 block text-muted-foreground">{detail}</span>
        {warning && <span className="mt-1 block font-semibold">{warning}</span>}
      </button>
      <button
        type="button"
        className={ICON_BUTTON}
        aria-label={`Move ${name} up`}
        disabled={!onUp}
        onClick={onUp}
      >
        <ChevronUp className="size-5" />
      </button>
      <button
        type="button"
        className={ICON_BUTTON}
        aria-label={`Move ${name} down`}
        disabled={!onDown}
        onClick={onDown}
      >
        <ChevronDown className="size-5" />
      </button>
      <button
        type="button"
        className={ICON_BUTTON}
        aria-label={`Remove ${name}`}
        onClick={onRemove}
      >
        <Trash2 className="size-5" />
      </button>
    </li>
  );
}

export function move<T>(list: T[], from: number, by: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(from + by, 0, item);
  return next;
}

/** The form for one exercise or meal. */
export function EditDialog({
  title,
  description,
  problem,
  canSave,
  onSave,
  onClose,
  children,
}: {
  title: string;
  description: string;
  problem?: string | null | undefined;
  canSave: boolean;
  onSave: () => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl bg-white p-6 text-black">
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl font-bold">{title}</DialogTitle>
          <DialogDescription className="text-base text-neutral-600">
            {description}
          </DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave) onSave();
          }}
        >
          {children}
          {problem && (
            <p role="alert" className="rounded-2xl bg-black p-4 font-semibold text-gold">
              {problem}
            </p>
          )}
          <button type="submit" className={MAIN_BUTTON} disabled={!canSave}>
            Done
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Asks before all changes of the coach are thrown away. */
export function UndoAll({
  what,
  clientName,
  disabled,
  onConfirm,
}: {
  what: "workouts" | "meals";
  clientName: string;
  disabled: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        className="min-h-12 w-full font-semibold text-muted-foreground hover:text-foreground"
        disabled={disabled}
      >
        Go back to the app&apos;s {what}
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Go back to the app&apos;s {what}?</AlertDialogTitle>
          <AlertDialogDescription>
            All your changes to {clientName}&apos;s {what} will be deleted. You can&apos;t undo
            this.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep mine</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Delete my changes</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Stays at the bottom of the screen while there is something to save. */
export function SaveBar({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "mt-6 space-y-2",
        show &&
          "sticky bottom-16 z-40 -mx-4 border-t border-border bg-background px-4 py-3 lg:bottom-0",
      )}
    >
      {children}
    </div>
  );
}
