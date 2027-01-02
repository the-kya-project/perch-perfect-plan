/**
 * Photo erase — cron every 15 minutes (job `photo-erase-15min`, :11/:26/:41/:56).
 *
 * Erases photo and PDF files whose record was removed, replaced or deleted at
 * least 24 hours ago and that nothing uses any more. The rules are in
 * src/lib/photoErase.ts; the list and the "still used?" check are in
 * 20261224010000_photo_erase_list.sql.
 *
 * Pause it with `select public.admin_set_photo_erasing(false);` (true to start
 * again). Files keep going on the list while it's paused.
 *
 * Auth: `Authorization: Bearer <cron_hook_token>`, the Vault secret pg_cron sends
 * (src/lib/cronAuth.ts). JSON body: { "dryRun": true } → counts only; nothing is
 * erased or sent. Answers 500 when a file or an alert failed (both are tried
 * again next run).
 */
import { createFileRoute } from "@tanstack/react-router";
import { withErrorTelemetry } from "@/lib/errorTelemetry";
import { withCronTelemetry } from "@/lib/cronTelemetry";
import { cronAuthFailure } from "@/lib/cronAuth";
import { ALERT_SENDER_NAME, alertSettings } from "@/lib/saveErrorAlerts";
import { PHOTO_ERASE_BATCH, runPhotoErase, type DueFile, type EraseCheck, type EraseStatus } from "@/lib/photoErase";

/** Stop starting new files after this long, well inside the function's limit. */
const TIME_BUDGET_MS = 40_000;

export const Route = createFileRoute("/api/public/hooks/photo-erase")({
  server: {
    handlers: {
      POST: withCronTelemetry(
        "photo-erase",
        withErrorTelemetry("/api/public/hooks/photo-erase", async ({ request }) => {
          const denied = await cronAuthFailure(request, "photo-erase");
          if (denied) return denied;

          let dryRun = false;
          try {
            dryRun = ((await request.json()) as { dryRun?: boolean } | null)?.dryRun === true;
          } catch {
            /* no body is fine */
          }

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const sb = supabaseAdmin as any; // these functions postdate the generated types
          const rpc = async (fn: string, args: Record<string, unknown> = {}) => {
            const { data, error } = await sb.rpc(fn, args);
            if (error) throw new Error(`${fn}: ${error.message}`);
            return data;
          };
          const status = async () => {
            const row = ((await rpc("photo_erase_status")) as EraseStatus[] | null)?.[0];
            if (!row) throw new Error("photo_erase_status: no answer");
            return row;
          };
          const due = async (limit: number) => ((await rpc("photo_erase_due", { p_limit: limit })) ?? []) as DueFile[];

          if (dryRun) return Response.json({ ok: true, dryRun: true, due: (await due(PHOTO_ERASE_BATCH)).length, status: await status() });

          const started = Date.now();
          const result = await runPhotoErase({
            status,
            due,
            check: async (id) => (await rpc("photo_erase_check", { p_id: id })) as EraseCheck,
            remove: async (bucket, path) => {
              const { error } = await sb.storage.from(bucket).remove([path]);
              if (error) throw new Error(`storage: ${error.message ?? error}`);
              if (bucket === "bird-photos") await (await import("@/lib/flockBirdPhoto.server")).removeFlockCopies(sb, [path]);
            },
            done: async (id) => (await rpc("photo_erase_done", { p_id: id })) === true,
            failed: async (id, error) => { await rpc("photo_erase_failed", { p_id: id, p_error: error }); },
            alert: async (email) => {
              const { sendTransactionalEmail, brevoBlockedAddresses } = await import("@/lib/brevoEmail.server");
              const { to } = alertSettings(process.env);
              if ((await brevoBlockedAddresses())?.has(to.toLowerCase())) throw new Error("alert address is on Brevo's blocklist");
              const res = await sendTransactionalEmail({ to, subject: email.subject, htmlContent: email.html, textContent: email.text, tag: "photo_erase_alert", senderName: ALERT_SENDER_NAME });
              if (!res.ok) throw new Error(`alert not sent: ${res.skipped ?? res.error ?? res.status}`);
            },
            alerted: async (kind) => { await rpc("photo_erase_alerted", { p_kind: kind }); },
            hasTime: () => Date.now() - started < TIME_BUDGET_MS,
          });
          const ok = result.failed === 0 && !result.alertFailed;
          return Response.json({ ok, ...result }, { status: ok ? 200 : 500 });
        }),
      ),
    },
  },
});
