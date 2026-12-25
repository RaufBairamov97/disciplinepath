/**
 * Push delivery through Firebase Cloud Messaging.
 *
 * Sends run through the Lovable connector gateway, so the Firebase service
 * account never reaches this codebase. When the Firebase connection is not
 * linked yet, `sendPush` reports `skipped` instead of throwing — reminders are
 * best-effort and must never break the job that triggers them.
 */
import { logger } from "./logger.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/firebase_messaging";

export type PushMessage = {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
};

export type PushResult =
  | { status: "sent" }
  | { status: "skipped"; reason: string }
  | { status: "stale"; reason: string }
  | { status: "failed"; reason: string };

export function pushConfigured(): boolean {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["FIREBASE_MESSAGING_API_KEY"]);
}

export async function sendPush(message: PushMessage): Promise<PushResult> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["FIREBASE_MESSAGING_API_KEY"];
  if (!lovableKey || !connectionKey) {
    return { status: "skipped", reason: "Firebase Cloud Messaging is not connected" };
  }

  const response = await fetch(`${GATEWAY_URL}/v1/projects/_/messages:send`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: {
        token: message.token,
        notification: { title: message.title, body: message.body },
        ...(message.data ? { data: message.data } : {}),
      },
    }),
  });

  if (response.ok) return { status: "sent" };

  const errorBody = await response.text();
  logger.error("push.send_failed", { status: response.status, body: errorBody.slice(0, 500) });

  // 404 UNREGISTERED / 400 INVALID_ARGUMENT mean the device token is dead.
  if (response.status === 404 || response.status === 400) {
    return { status: "stale", reason: `Device token rejected [${response.status}]` };
  }
  return {
    status: "failed",
    reason: `Push failed [${response.status}]: ${errorBody.slice(0, 200)}`,
  };
}
