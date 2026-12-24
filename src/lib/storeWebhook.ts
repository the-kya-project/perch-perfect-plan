/**
 * What the RevenueCat webhook (/api/public/revenuecat/webhook) and "sync my
 * purchases" do (backlog 1.22). Everything they need from RevenueCat and the
 * database comes in through `deps`, so npm run test:store-billing runs them
 * on fixtures; the real wiring is storeWebhook.server.ts.
 *
 * Like the Stripe webhook, it never trusts event order: whatever the event
 * (purchase, renewal, cancellation, billing issue, refund, expiration…), it
 * re-reads the subscriber from RevenueCat and writes every Flock subscription
 * from that. Each event is claimed once in billing_events (provider apple or
 * google); one that fails is left unfinished and the error goes up, so the
 * route answers 500 and RevenueCat retries.
 */
import { accountForEvent, RC_MEMBERSHIP_EVENTS, STORE_SANDBOX_ONLY, storeRowsFromSubscriber, storeSourceFor, type RcSubscriber, type RcWebhookEvent, type StoreRow } from "./storeBilling";

export type StoreDeps = {
  /** GET /v1/subscribers/{app_user_id} (secret key, server only). */
  fetchSubscriber(userId: string): Promise<RcSubscriber>;
  record(userId: string, row: StoreRow): Promise<void>;
  /** May this store's purchase be written for this account (storeTestAccess.ts)? */
  mayRecord(userId: string, source: "apple" | "google"): boolean;
  /** True when the event still needs handling. */
  claimEvent(provider: "apple" | "google", eventId: string, type: string, objectId: string | null): Promise<boolean>;
  finishEvent(provider: "apple" | "google", eventId: string, outcome: string): Promise<void>;
  /** After the rows are written: if this account can't use the Flock (backlog
   *  2.14), Brittany is told. The rows themselves give no access. */
  settleBarred?(userId: string): Promise<void>;
  now?(): Date;
};

export type StoreResult =
  | { handled: "recorded"; rows: number; ignored: string[] }
  | { handled: "duplicate" }
  | { handled: "ignored"; why: string };

/** Re-read one account's subscriptions and write them (also "sync my purchases"). */
export async function syncAccount(userId: string, deps: StoreDeps): Promise<{ rows: StoreRow[]; ignored: string[] }> {
  const subscriber = await deps.fetchSubscriber(userId);
  const all = storeRowsFromSubscriber(userId, subscriber, deps.now?.() ?? new Date());
  const rows = all.rows.filter((row) => deps.mayRecord(userId, row.source));
  const ignored = [...all.ignored, ...all.rows.filter((row) => !rows.includes(row)).map((row) => `${row.source} isn't open to this account`)];
  for (const row of rows) await deps.record(userId, row);
  if (rows.length) await deps.settleBarred?.(userId);
  return { rows, ignored };
}

export async function handleStoreEvent(event: RcWebhookEvent, deps: StoreDeps): Promise<StoreResult> {
  if (!event?.id || !event.type) return { handled: "ignored", why: "not a RevenueCat event" };
  if (event.type === "TEST") return { handled: "ignored", why: "test event" };
  if (STORE_SANDBOX_ONLY && event.environment !== "SANDBOX") return { handled: "ignored", why: `environment ${event.environment ?? "unknown"} (store billing is sandbox only)` };
  if (!RC_MEMBERSHIP_EVENTS.has(event.type)) return { handled: "ignored", why: event.type };
  const provider = storeSourceFor(event.store);
  if (!provider) return { handled: "ignored", why: `store ${event.store ?? "unknown"}` };
  const userId = accountForEvent(event);
  if (!userId) return { handled: "ignored", why: "no account id (an anonymous app user)" };
  if (!deps.mayRecord(userId, provider)) return { handled: "ignored", why: `${provider} isn't open to this account` };

  const fresh = await deps.claimEvent(provider, event.id, event.type, event.product_id ?? null);
  if (!fresh) return { handled: "duplicate" };
  const { rows, ignored } = await syncAccount(userId, deps);
  await deps.finishEvent(provider, event.id, `recorded ${rows.length}${ignored.length ? `, ignored: ${ignored.join("; ")}` : ""}`.slice(0, 200));
  return { handled: "recorded", rows: rows.length, ignored };
}

/** The webhook's Authorization header must equal the shared secret, compared
 *  in constant time. */
export function webhookAuthorized(header: string | null | undefined, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  const given = header.replace(/^Bearer\s+/i, "");
  if (given.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) diff |= given.charCodeAt(i) ^ secret.charCodeAt(i);
  return diff === 0;
}
