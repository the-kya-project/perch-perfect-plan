/**
 * The daily trial reminder run (job `billing-trial-reminders-daily`, 14:20
 * UTC; /api/public/hooks/trial-reminders). For every trial ending within 31
 * days with no card on file, it works out which reminder is due
 * (billingTrials.ts, reminderDue: 30 days out, skipped for trials under 30
 * days; 7 days out), records it once in billing_trial_reminders, and emails
 * the member. The in-app prompt (Membership and the Feed) reads the same rule
 * from the member's own row, so it shows whether or not the email went.
 *
 * Does nothing while billing is off. Everything it touches comes in through
 * `deps`, so npm run test:billing runs it on fixtures.
 */
import { reminderDue, type ReminderKind } from "./billingTrials";

export type EndingTrial = { user_id: string; subscription_id: string; plan: string; trial_start: string | null; trial_end: string; /** Canceled: never asked for a card. */ canceled?: boolean };

export type ReminderDeps = {
  enabled: boolean;
  ending(): Promise<EndingTrial[]>;
  /** Records the reminder; false when it was already recorded (sent before). */
  claim(t: EndingTrial, kind: ReminderKind): Promise<boolean>;
  send(t: EndingTrial, kind: ReminderKind): Promise<"sent" | "skipped" | "failed">;
  markEmailed(t: EndingTrial, kind: ReminderKind): Promise<void>;
  /** Forgets a reminder whose email failed, so tomorrow's run tries again. */
  release(t: EndingTrial, kind: ReminderKind): Promise<void>;
};

export type ReminderResult = { off: true } | { off: false; due: number; sent: number; skipped: number; failed: number; already: number };

export async function runTrialReminders(deps: ReminderDeps, now: Date = new Date()): Promise<ReminderResult> {
  if (!deps.enabled) return { off: true };
  const out = { off: false as const, due: 0, sent: 0, skipped: 0, failed: 0, already: 0 };
  for (const t of await deps.ending()) {
    if (t.canceled) continue;
    const kind = reminderDue(t.trial_start, t.trial_end, now);
    if (!kind) continue;
    out.due += 1;
    if (!(await deps.claim(t, kind))) { out.already += 1; continue; }
    const r = await deps.send(t, kind);
    out[r] += 1;
    if (r === "sent") await deps.markEmailed(t, kind);
    if (r === "failed") await deps.release(t, kind);
  }
  return out;
}
