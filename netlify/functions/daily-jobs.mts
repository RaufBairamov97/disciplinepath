/** Netlify runs this once a day: workout reminders, and accounts whose paid month is over. */
import { hkdfSync } from "node:crypto";

export default async function dailyJobs() {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  const site = process.env["URL"];
  if (!secret || !site) {
    console.log("The daily jobs are not set up: SUPABASE_SERVICE_ROLE_KEY is missing");
    return;
  }
  // The same key as cronSecret() in src/lib/api/push.server.ts.
  const own = Buffer.from(hkdfSync("sha256", secret, "discipline", "daily reminders", 32));
  await Promise.all(
    ["daily-reminders", "due-deletions"].map(async (job) => {
      const response = await fetch(`${site}/api/public/cron/${job}`, {
        method: "POST",
        headers: { "x-cron-secret": own.toString("base64url") },
      });
      console.log(job, response.status);
    }),
  );
}

// 14:00 UTC is 9 AM in New York and 6 AM in Los Angeles, an hour later in summer.
export const config = { schedule: "0 14 * * *" };
