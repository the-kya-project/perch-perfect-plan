// Pausing and removing Flock members (backlog 2.14): the admin actions that
// need more than the database. Every one runs the database function as the
// caller first, which refuses anyone but an admin (and yourself, and another
// admin), so nothing here decides who may act.
//
// Removing someone is saved before Stripe is called: whatever happens next,
// their access has ended, and /api/public/hooks/flock-removals finishes a
// cancellation, an alert or a message that didn't go.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { RemovalRefund } from "./removalRefund";

type Ctx = { supabase: any; userId: string };

export type StandingFailure = "not_allowed" | "self" | "admin" | "reason" | "already" | "account_exists" | "error";
export type StandingResult = { ok: true; emailed?: boolean; confirmed?: boolean } | { ok: false; reason: StandingFailure };

function why(message: string): StandingFailure {
  if (/admins only/.test(message)) return "not_allowed";
  if (/standing_self/.test(message)) return "self";
  if (/standing_admin/.test(message)) return "admin";
  if (/reason_/.test(message)) return "reason";
  if (/already_|not_paused|not_removed/.test(message)) return "already";
  if (/account_exists/.test(message)) return "account_exists";
  return "error";
}

async function call(ctx: Ctx, fn: string, args: Record<string, unknown>): Promise<StandingResult> {
  const { error } = await ctx.supabase.rpc(fn, args);
  if (!error) return { ok: true };
  const reason = why(error.message);
  if (reason === "error") console.error(`[flock standing] ${fn} failed`, error.code);
  return { ok: false, reason };
}

const act = z.object({ userId: z.string().uuid(), reason: z.string().trim().min(1).max(2000), note: z.string().max(2000).optional() });
const undo = z.object({ userId: z.string().uuid(), note: z.string().max(2000).optional() });

async function emailed(userId: string, kind: "paused" | "removed" | "pause_ended" | "let_back_in"): Promise<boolean> {
  const { emailMember } = await import("./removalBilling.server");
  return emailMember(userId, kind).catch(() => false);
}

export const pauseMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.input<typeof act>) => act.parse(d))
  .handler(async ({ data, context }): Promise<StandingResult> => {
    const r = await call(context as Ctx, "admin_flock_pause", { p_user_id: data.userId, p_reason: data.reason, p_note: data.note ?? null });
    return r.ok ? { ok: true, emailed: await emailed(data.userId, "paused") } : r;
  });

export const endPause = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.input<typeof undo>) => undo.parse(d))
  .handler(async ({ data, context }): Promise<StandingResult> => {
    const r = await call(context as Ctx, "admin_flock_end_pause", { p_user_id: data.userId, p_note: data.note ?? null });
    return r.ok ? { ok: true, emailed: await emailed(data.userId, "pause_ended") } : r;
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.input<typeof act>) => act.parse(d))
  .handler(async ({ data, context }): Promise<StandingResult> => {
    const r = await call(context as Ctx, "admin_flock_remove", { p_user_id: data.userId, p_reason: data.reason, p_note: data.note ?? null });
    if (!r.ok) return r;
    // The member's message gives the refund amount, so Stripe goes first.
    const { endMembership, tellBrittany } = await import("./removalBilling.server");
    const confirmed = await endMembership(data.userId).then((x) => x.ok, () => false);
    const [mail] = await Promise.all([emailed(data.userId, "removed"), tellBrittany(data.userId).catch(() => null)]);
    return { ok: true, confirmed, emailed: mail };
  });

export const letMemberBackIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.input<typeof undo>) => undo.parse(d))
  .handler(async ({ data, context }): Promise<StandingResult> => {
    const r = await call(context as Ctx, "admin_flock_let_back_in", { p_user_id: data.userId, p_note: data.note ?? null });
    return r.ok ? { ok: true, emailed: await emailed(data.userId, "let_back_in") } : r;
  });

/** "Try again now" on a cancellation Stripe hasn't confirmed. */
export const retryCancellation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<StandingResult> => {
    const r = await call(context as Ctx, "admin_flock_person", { p_user_id: data.userId });
    if (!r.ok) return r;
    const { endMembership, tellBrittany } = await import("./removalBilling.server");
    const confirmed = await endMembership(data.userId).then((x) => x.ok, () => false);
    await tellBrittany(data.userId).catch(() => null);
    return { ok: true, confirmed };
  });

export type RefundPreview = { ok: true; refunds: RemovalRefund[] } | { ok: false };

/** The amount on the remove form, from Stripe. */
export const previewRemovalRefund = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<RefundPreview> => {
    const r = await call(context as Ctx, "admin_flock_person", { p_user_id: data.userId });
    if (!r.ok) return { ok: false };
    try {
      const { previewRefunds } = await import("./removalBilling.server");
      return { ok: true, refunds: await previewRefunds(data.userId) };
    } catch (err) {
      console.error("[flock standing] refund preview failed", (err as { code?: string })?.code ?? "unknown");
      return { ok: false };
    }
  });
