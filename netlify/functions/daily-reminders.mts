/** Netlify runs this once a day. It asks the app to send the workout reminders. */
import { hkdfSync } from "node:crypto";

export default async function dailyReminders() {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  const site = process.env["URL"];
  if (!secret || !site) {
    console.log("Reminders are not set up: SUPABASE_SERVICE_ROLE_KEY is missing");
    return;
  }
  // The same key as cronSecret() in src/lib/api/push.server.ts.
  const own = Buffer.from(hkdfSync("sha256", secret, "discipline", "daily reminders", 32));
  const response = await fetch(`${site}/api/public/cron/daily-reminders`, {
    method: "POST",
    headers: { "x-cron-secret": own.toString("base64url") },
  });
  console.log("Reminders", response.status);
}

// 14:00 UTC is 9 AM in New York and 6 AM in Los Angeles, an hour later in summer.
export const config = { schedule: "0 14 * * *" };
