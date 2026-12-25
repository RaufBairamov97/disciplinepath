import * as React from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { getSignInHelp } from "@/lib/signin-help.functions";

export function SignInHelp() {
  const ask = useServerFn(getSignInHelp);
  const [kind, setKind] = React.useState<"signin" | "email">("signin");
  const [problem, setProblem] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [answer, setAnswer] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem.trim().length < 10) {
      setError("Please describe the problem in a bit more detail.");
      return;
    }
    setBusy(true);
    setError(null);
    setAnswer(null);
    try {
      const r = await ask({ data: { problem, kind } });
      if (r.ok) setAnswer(r.text);
      else setError(r.error);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Trouble signing in or getting emails?
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogTitle>Get help signing in</DialogTitle>
        <DialogDescription>
          Describe what's happening and our assistant will suggest steps to fix it. Never include
          your password.
        </DialogDescription>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={kind === "signin" ? "default" : "outline"}
              onClick={() => setKind("signin")}
            >
              Can't sign in
            </Button>
            <Button
              type="button"
              variant={kind === "email" ? "default" : "outline"}
              onClick={() => setKind("email")}
            >
              No email arrived
            </Button>
          </div>
          <Textarea
            rows={4}
            maxLength={1500}
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            placeholder="e.g. I asked for a password reset 10 minutes ago but nothing came."
          />
          <Button type="submit" className="w-full font-bold" disabled={busy}>
            {busy ? "Thinking…" : "Suggest fixes"}
          </Button>
        </form>
        {error && (
          <p role="alert" className="text-sm font-medium">
            {error}
          </p>
        )}
        {answer && (
          <div className="max-h-72 overflow-y-auto whitespace-pre-wrap border border-border bg-surface/60 p-3 text-sm">
            {answer}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
