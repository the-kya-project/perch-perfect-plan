/**
 * Trial reminders — daily cron (job `billing-trial-reminders-daily`, 14:20 UTC).
 *
 * Trial-first billing (Nov 30, 2026): a member whose free trial ends within 30
 * days (skipped for trials shorter than that) and again within 7 days, with no
 * card on file, gets an email linking to Membership and billing to add one.
 * Each reminder goes once per trial end. The rules are in
 * src/lib/billingReminders.ts and src/lib/billingTrials.ts; the words in
 * src/lib/billingEmails.ts (a draft for Brittany's review).
 *
 * The same run then sends the emails before a charge (src/lib/billingNotices.ts):
 * a yearly renewal 30 days ahead, and a trial with a card saved 7 days ahead.
 * Neither part stops the other: a part that breaks is reported (500) after both
 * have run.
 *
 * Does nothing unless website billing is on (webBillingAccess.ts). It emails only
 * people with a Stripe membership row, so nobody who hasn't joined on the
 * website. Previews never email (brevoEmail.server.ts).
 *
 * Auth: `Authorization: Bearer <cron_hook_token>`, the Vault secret pg_cron sends
 * (src/lib/cronAuth.ts).
 */
import { withErrorTelemetry } from "@/lib/errorTelemetry";
import { createFileRoute } from "@tanstack/react-router";
import { withCronTelemetry } from "@/lib/cronTelemetry";
import { cronAuthFailure } from "@/lib/cronAuth";
import { webBillingEnabled, webBillingFor } from "@/lib/webBillingAccess";
import { runTrialReminders, type EndingTrial } from "@/lib/billingReminders";

export const Route = createFileRoute("/api/public/hooks/trial-reminders")({
  server: {
    handlers: {
      POST: withCronTelemetry(
        "trial-reminders",
        withErrorTelemetry("/api/public/hooks/trial-reminders", async ({ request }) => {
          const denied = await cronAuthFailure(request, "trial-reminders");
          if (denied) return denied;

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const sb = supabaseAdmin as any;
          const { buildTrialReminderEmail } = await import("@/lib/billingEmails");
          const { sendTransactionalEmail } = await import("@/lib/brevoEmail.server");

          const enabled = webBillingEnabled(process.env);
          const reminders = runTrialReminders({
            enabled,
            ending: async () => {
              const { data, error } = await sb.rpc("billing_trials_ending", { p_within_days: 31 });
              if (error) throw new Error(`billing_trials_ending: ${error.message}`);
              const ending = ((data ?? []) as EndingTrial[]).filter((t) => webBillingFor(process.env, t.user_id));
              if (!ending.length) return ending;
              // Someone who has canceled isn't reminded to add a card.
              const { data: rows, error: rowsError } = await sb.from("entitlements").select("external_ref")
                .eq("source", "stripe").eq("will_renew", false).in("external_ref", ending.map((t) => t.subscription_id));
              if (rowsError) throw new Error(`entitlements: ${rowsError.message}`);
              const canceled = new Set(((rows ?? []) as { external_ref: string }[]).map((r) => r.external_ref));
              return ending.map((t) => ({ ...t, canceled: canceled.has(t.subscription_id) }));
            },
            claim: async (t, kind) => {
              const { data, error } = await sb.from("billing_trial_reminders")
                .upsert({ user_id: t.user_id, subscription_id: t.subscription_id, kind, trial_end: t.trial_end }, { onConflict: "subscription_id,kind,trial_end", ignoreDuplicates: true })
                .select("id");
              if (error) throw new Error(`billing_trial_reminders: ${error.message}`);
              return (data ?? []).length > 0;
            },
            send: async (t, kind) => {
              const { data: who } = await sb.auth.admin.getUserById(t.user_id);
              const email = who?.user?.email as string | undefined;
              if (!email) return "skipped";
              const first = (who?.user?.user_metadata?.first_name as string | undefined) ?? null;
              const mail = buildTrialReminderEmail(kind, { trialEnd: t.trial_end, founder: t.plan === "founding", firstName: first });
              const sent = await sendTransactionalEmail({ to: email, subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tag: "trial_reminder" });
              return sent.ok ? "sent" : sent.skipped ? "skipped" : "failed";
            },
            markEmailed: async (t, kind) => {
              await sb.from("billing_trial_reminders").update({ emailed: true })
                .eq("subscription_id", t.subscription_id).eq("kind", kind).eq("trial_end", t.trial_end);
            },
            release: async (t, kind) => {
              await sb.from("billing_trial_reminders").delete()
                .eq("subscription_id", t.subscription_id).eq("kind", kind).eq("trial_end", t.trial_end);
            },
          });
          const [reminded] = await Promise.allSettled([reminders]);
          const { sendChargeNotices } = await import("@/lib/billingNotices.server");
          const [noticed] = await Promise.allSettled([sendChargeNotices(enabled)]);
          if (reminded.status === "rejected") throw reminded.reason;
          if (noticed.status === "rejected") throw noticed.reason;
          const result = reminded.value;
          const notices = noticed.value;
          const failed = (!result.off && result.failed > 0) || (!notices.off && notices.failed > 0);
          return Response.json({ ok: !failed, ...result, notices }, { status: failed ? 500 : 200 });
        }),
      ),
    },
  },
});
