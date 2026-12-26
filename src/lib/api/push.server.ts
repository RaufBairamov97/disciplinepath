/**
 * Phone notifications, sent straight to the browser makers (Web Push).
 *
 * Nothing to set up: the keys come from the server's own Supabase secret. If
 * that secret is ever replaced, people's devices sign up again by themselves
 * the next time they open the app.
 *
 * Sending is best effort. It never throws, so it can't break what triggered it.
 */
import { createECDH, hkdfSync, timingSafeEqual } from "node:crypto";
import { generateRequestDetails } from "web-push";
import { readDevice, type PushMessage } from "@/lib/push-devices";
import { logger } from "./logger.server";
import { siteUrl } from "./site-url.server";
import { serviceClient } from "./supabase.server";

const HOUR = 3600;
const AT_ONCE = 20;

const secretFor = (use: string): Buffer => {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  return Buffer.from(hkdfSync("sha256", secret, "discipline", use, 32));
};

export function pushKeys() {
  const pair = createECDH("prime256v1");
  pair.setPrivateKey(secretFor("push notifications"));
  return {
    publicKey: pair.getPublicKey("base64url"),
    // Leading zeros count: the key is always 32 bytes.
    privateKey: secretFor("push notifications").toString("base64url"),
  };
}

/** What the daily job sends along, to show that it is ours. */
export const cronSecret = () => secretFor("daily reminders").toString("base64url");

export function isCronSecret(given: string | null): boolean {
  const own = process.env["DP_CRON_SECRET"] ?? process.env["LOVABLE_CRON_SECRET"];
  return [own, cronSecret()].some((secret) => {
    if (!secret || !given) return false;
    const [a, b] = [Buffer.from(secret), Buffer.from(given)];
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

type Result = "sent" | "gone" | "failed";

async function sendTo(token: string, message: PushMessage): Promise<Result> {
  const device = readDevice(token);
  // Also devices from the old notification service.
  if (!device) return "gone";
  try {
    const request = generateRequestDetails(device, JSON.stringify(message), {
      vapidDetails: { subject: siteUrl(), ...pushKeys() },
      TTL: message.kind === "train" ? 8 * HOUR : 24 * HOUR,
      urgency: message.kind === "train" ? "normal" : "high",
    });
    const response = await fetch(request.endpoint, {
      method: request.method,
      headers: request.headers as Record<string, string>,
      body: request.body as BodyInit,
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) return "sent";
    // 403: this device signed up with a key we no longer use.
    if ([403, 404, 410].includes(response.status)) return "gone";
    logger.error("push.send_failed", { status: response.status });
    return "failed";
  } catch (error) {
    logger.error("push.send_failed", { reason: error instanceof Error ? error.name : "unknown" });
    return "failed";
  }
}

export type Outgoing = { id: string; token: string; message: PushMessage };

/** Sends each message, and forgets the devices that are gone. */
export async function sendAll(outgoing: Outgoing[]) {
  const count = { sent: 0, gone: 0, failed: 0 };
  const gone: string[] = [];
  for (let i = 0; i < outgoing.length; i += AT_ONCE) {
    await Promise.all(
      outgoing.slice(i, i + AT_ONCE).map(async ({ id, token, message }) => {
        const result = await sendTo(token, message);
        count[result] += 1;
        if (result === "gone") gone.push(id);
      }),
    );
  }
  for (let i = 0; i < gone.length; i += AT_ONCE) {
    await serviceClient()
      .from("push_tokens")
      .update({ is_active: false })
      .in("id", gone.slice(i, i + AT_ONCE));
  }
  return count;
}

/** To every device of one person. Does nothing when they have none. */
export async function notify(userId: string, message: PushMessage): Promise<void> {
  try {
    const { data, error } = await serviceClient()
      .from("push_tokens")
      .select("id, token")
      .eq("user_id", userId)
      .eq("is_active", true)
      .limit(20);
    if (error) throw error;
    await sendAll(data.map((device) => ({ ...device, message })));
  } catch (error) {
    logger.error("push.notify_failed", {
      reason: error instanceof Error ? error.message : "unknown",
    });
  }
}
