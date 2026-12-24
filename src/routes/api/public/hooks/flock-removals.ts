/**
 * Removed Flock members — cron every 15 minutes (job `flock-removals-15min`).
 *
 * Finishes what a removal couldn't (backlog 2.14): cancels in Stripe the
 * memberships it hasn't confirmed, sends Brittany the emails she's due (the
 * refund to send by hand; a cancellation that still fails, once a day; a store
 * membership that renewed), and sends a member's message that didn't go.
 * Usually there's nothing, and it stops after three small reads. The rules are
 * in src/lib/removalBilling.ts. It never sends a refund.
 *
 * Auth: `Authorization: Bearer <cron_hook_token>` (src/lib/cronAuth.ts).
 * Answers 500 while anything is unfinished, so it shows in cron_hook_run.
 */
import { withErrorTelemetry } from "@/lib/errorTelemetry";
import { createFileRoute } from "@tanstack/react-router";
import { withCronTelemetry } from "@/lib/cronTelemetry";
import { cronAuthFailure } from "@/lib/cronAuth";

export const Route = createFileRoute("/api/public/hooks/flock-removals")({
  server: {
    handlers: {
      POST: withCronTelemetry(
        "flock-removals",
        withErrorTelemetry("/api/public/hooks/flock-removals", async ({ request }) => {
          const denied = await cronAuthFailure(request, "flock-removals");
          if (denied) return denied;
          const { runFlockRemovals } = await import("@/lib/removalBilling.server");
          const r = await runFlockRemovals();
          const ok = r.unconfirmed + r.alertsFailed + r.messagesFailed === 0;
          return Response.json({ ok, ...r }, { status: ok ? 200 : 500 });
        }),
      ),
    },
  },
});
