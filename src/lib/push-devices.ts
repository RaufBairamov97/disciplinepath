/** What a browser gives us so that we can reach it. Used by the browser and the server. */
import { z } from "zod";

/** The phone and browser makers' own notification services. We never send anywhere else. */
const SERVICES =
  /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

const isPushService = (address: string) => {
  try {
    const url = new URL(address);
    return url.protocol === "https:" && url.port === "" && SERVICES.test(url.hostname);
  } catch {
    return false;
  }
};

export const deviceSchema = z.object({
  endpoint: z.string().max(2000).refine(isPushService, "Unknown notification service"),
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{80,100}={0,2}$/),
    auth: z.string().regex(/^[\w-]{16,32}={0,2}$/),
  }),
});
export type Device = z.infer<typeof deviceSchema>;

/** The same device always becomes the same text, so it is saved once. */
export const deviceToken = ({ endpoint, keys }: Device) =>
  JSON.stringify({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } });

export function readDevice(token: string): Device | null {
  try {
    const device = deviceSchema.safeParse(JSON.parse(token));
    return device.success ? device.data : null;
  } catch {
    return null;
  }
}

/** What a notification says. The words themselves are in public/push-sw.js. */
export type PushMessage =
  | { kind: "train"; workout: string; minutes: number; streak: number }
  | { kind: "message"; from: "coach" | "client" }
  | { kind: "client"; event: "needs-coach" | "picked-up" | "new-coach" }
  | { kind: "booking"; status: "requested" | "confirmed" | "declined" | "cancelled" };
