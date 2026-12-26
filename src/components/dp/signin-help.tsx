/** Answers for people who can't get in. All of it is in the app: nothing they do here is sent. */
import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useSocialLogins } from "@/lib/social-login";

type Answer = { problem: string; steps: string[]; social?: boolean };

const ANSWERS: Answer[] = [
  {
    problem: "My password doesn't work",
    steps: [
      "Check that the email is the one you joined with.",
      "Tap Forgot password? and we send you a link.",
      "Open the link on this device and pick a new password.",
    ],
  },
  {
    problem: "No email came",
    steps: [
      "Look in Spam and Promotions.",
      "Wait 5 minutes. It can be slow.",
      "Check that you typed your email right, then ask again. Only the newest link works.",
    ],
  },
  {
    problem: "The link doesn't work",
    steps: [
      "A link works once, and only for a short time.",
      "Ask for a new one and open it right away.",
      "Open it on the same phone or computer you asked from.",
    ],
  },
  {
    problem: "I just joined and can't get in",
    steps: [
      "We sent you an email. Open the link in it first.",
      "Then come back here and log in with your email and password.",
    ],
  },
  {
    problem: "I joined with Google or Apple",
    social: true,
    steps: [
      "You have no password here. Use the same button again.",
      "If Apple hid your email, always use the Apple button.",
    ],
  },
];

export function SignInHelp() {
  const social = useSocialLogins().length > 0;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="min-h-11 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Can't get in?
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogTitle className="text-2xl font-bold">Can't get in?</DialogTitle>
        <DialogDescription className="text-base">Tap what happened.</DialogDescription>
        <ul>
          {ANSWERS.filter((answer) => social || !answer.social).map((answer) => (
            <li key={answer.problem} className="border-b border-border">
              <details name="login-help" className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 text-lg font-bold focus-visible:outline-2 focus-visible:outline-foreground [&::-webkit-details-marker]:hidden">
                  <span className="flex-1">{answer.problem}</span>
                  <ChevronDown
                    className="size-5 shrink-0 transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <ol className="list-decimal space-y-2 pb-5 pl-5 text-lg">
                  {answer.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground">
          Do you train with a coach already? They can check the email you joined with.
        </p>
        <p className="text-muted-foreground">
          Are you a coach?{" "}
          <Link to="/coach-login" className="underline underline-offset-4">
            Coach login
          </Link>
        </p>
      </DialogContent>
    </Dialog>
  );
}
