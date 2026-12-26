/** Deleting accounts: right away, or when the paid month is over. */
import { AppError } from "./app-error";
import { endAllPlans, endPlanLater, findMember, keepPlan } from "./billing.server";
import { logger, serializeError } from "./logger.server";
import { notify } from "./push.server";
import { serviceClient } from "./supabase.server";
import { PHOTO_BUCKET } from "@/lib/photo-bucket";
import { getStripe } from "@/lib/stripe.server";

type Account = { id: string; email: string | null };
export type Deletion = { after: string; endedPlan: boolean };

/** Photos are not part of the database, so they have to go one by one. */
async function deletePhotos(supabase: ReturnType<typeof serviceClient>, userId: string) {
  const bucket = supabase.storage.from(PHOTO_BUCKET);
  const inside = async (folder: string) => {
    const { data, error } = await bucket.list(folder, { limit: 1000 });
    if (error) throw AppError.internal("Could not find the photos");
    return data.map(({ name }) => `${folder}/${name}`);
  };
  // A folder is gone once its photos are, so this ends when none are left.
  for (let checkIns = await inside(userId); checkIns.length; checkIns = await inside(userId)) {
    const photos: string[] = [];
    for (const checkIn of checkIns) photos.push(...(await inside(checkIn)));
    const { data, error } = await bucket.remove(photos.length ? photos : checkIns);
    if (error || data.length === 0) throw AppError.internal("Could not delete the photos");
  }
}

/** Coaches first pass their clients on. Admin accounts are never deleted from the app. */
async function requireDeletable(userId: string) {
  const supabase = serviceClient();
  const [roles, clients] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", userId),
    supabase.from("client_coaches").select("client_id").eq("coach_id", userId).limit(1),
  ]);
  if (roles.error || clients.error) throw AppError.internal("Could not check the account");
  if (roles.data.some(({ role }) => role === "admin"))
    throw AppError.forbidden("An admin account can't be deleted here");
  if (clients.data.length > 0) throw AppError.conflict("Another coach has to pick up your clients");
}

/**
 * Deletes the account now. The plan ends first: if Stripe does not confirm,
 * nothing is deleted, so nobody keeps paying for an account that is gone. Every
 * step can be repeated, so trying again after a failure is safe.
 *
 * What stays: the signed form, without its link to an account, and Stripe's
 * own payment records.
 */
export async function deleteAccount(account: Account): Promise<void> {
  await requireDeletable(account.id);
  const supabase = serviceClient();
  if (account.email) await endAllPlans(getStripe(), { id: account.id, email: account.email });
  await deletePhotos(supabase, account.id);

  const [coaches, sessions] = await Promise.all([
    supabase.from("client_coaches").select("coach_id").eq("client_id", account.id),
    supabase
      .from("session_bookings")
      .select("id")
      .eq("client_id", account.id)
      .in("status", ["requested", "confirmed"])
      .gt("starts_at", new Date().toISOString())
      .limit(1),
  ]);

  // Everything else in the database goes with the account. The database refuses
  // when a coach got a client in the meantime.
  const { error } = await supabase.auth.admin.deleteUser(account.id);
  if (error) throw AppError.internal("Could not delete the account");

  if (sessions.data?.length) {
    await Promise.all(
      (coaches.data ?? []).map(({ coach_id }) =>
        notify(coach_id, { kind: "booking", status: "cancelled" }),
      ),
    );
  }
}

/** Lets them finish what they paid for. The daily job deletes the account after that. */
export async function deleteAccountLater(account: Account): Promise<Deletion> {
  await requireDeletable(account.id);
  const waiting = await pendingDeletion(account);
  if (waiting) return waiting;
  const plan =
    account.email && (await endPlanLater(getStripe(), { id: account.id, email: account.email }));
  if (!plan) throw AppError.conflict("There is no paid time to finish");
  const { error } = await serviceClient()
    .from("account_deletions")
    .upsert({ user_id: account.id, delete_after: plan.until, ended_plan: plan.stopped });
  if (error) throw AppError.internal("Could not save the date");
  return { after: plan.until, endedPlan: plan.stopped };
}

/** Someone who starts paying again, here or on Stripe's page, wants to stay. */
export async function pendingDeletion(account: Account): Promise<Deletion | null> {
  const table = serviceClient().from("account_deletions");
  const { data, error } = await table
    .select("delete_after, ended_plan")
    .eq("user_id", account.id)
    .maybeSingle();
  if (error) throw AppError.internal("Could not read the date");
  if (!data) return null;
  if (account.email) {
    const { live } = await findMember(getStripe(), { id: account.id, email: account.email });
    if (live && !live.cancel_at_period_end && live.cancel_at === null) {
      await forget(account.id);
      return null;
    }
  }
  return { after: data.delete_after, endedPlan: data.ended_plan };
}

async function forget(userId: string) {
  const { error } = await serviceClient().from("account_deletions").delete().eq("user_id", userId);
  if (error) throw AppError.internal("Could not remove the date");
}

export async function keepAccount(account: Account): Promise<void> {
  const waiting = await pendingDeletion(account);
  if (!waiting) return;
  if (waiting.endedPlan && account.email)
    await keepPlan(getStripe(), { id: account.id, email: account.email });
  await forget(account.id);
}

/** For the daily job. One account that fails does not stop the others. */
export async function deleteDueAccounts() {
  const supabase = serviceClient();
  const { data, error } = await supabase
    .from("account_deletions")
    .select("user_id")
    .lte("delete_after", new Date().toISOString())
    .order("delete_after")
    .limit(20);
  if (error) throw AppError.internal("Could not read the accounts");
  const count = { deleted: 0, kept: 0, waiting: 0, failed: 0 };
  for (const { user_id } of data) {
    try {
      const found = await supabase.auth.admin.getUserById(user_id);
      if (found.error) throw found.error;
      const account = { id: user_id, email: found.data.user.email ?? null };
      if (!(await pendingDeletion(account))) {
        count.kept += 1;
        continue;
      }
      // Stripe can be a little later than the date. Then tomorrow is soon enough.
      const { live } = account.email
        ? await findMember(getStripe(), { id: user_id, email: account.email })
        : { live: null };
      if (live) {
        count.waiting += 1;
        continue;
      }
      await deleteAccount(account);
      count.deleted += 1;
    } catch (reason) {
      count.failed += 1;
      logger.error("Could not delete a due account", {
        userId: user_id,
        error: serializeError(reason),
      });
    }
  }
  return count;
}
