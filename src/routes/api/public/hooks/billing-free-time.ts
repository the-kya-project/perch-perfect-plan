/**
 * Free time owed to website members — cron every 15 minutes (job
 * `billing-free-time-15min`).
 *
 * Moves the next Stripe charge past a gift, or adds a rescue adopter's months,
 * when it couldn't be done on the spot. Usually there's nothing, and it stops
 * after two small reads. The rules are in src/lib/freeTime.ts. It never charges or
 * refunds anyone, and does nothing while web billing is off.
 *
 * Auth: `Authorization: Bearer <cron_hook_token>` (src/lib/cronAuth.ts).
 * Answers 500 when a charge couldn't be moved, so it shows in cron_hook_run.
 */
import { withErrorTelemetry } from "@/lib/errorTelemetry";
import { createFileRoute } from "@tanstack/react-router";
import { withCronTelemetry } from "@/lib/cronTelemetry";
import { cronAuthFailure } from "@/lib/cronAuth";

export const Route = createFileRoute("/api/public/hooks/billing-free-time")({
  server: {
    handlers: {
      POST: withCronTelemetry(
        "billing-free-time",
        withErrorTelemetry("/api/public/hooks/billing-free-time", async ({ request }) => {
          const denied = await cronAuthFailure(request, "billing-free-time");
          if (denied) return denied;
          const { settleFreeTime } = await import("@/lib/freeTime.server");
          const r = await settleFreeTime(null);
          return Response.json({ ok: r.failed === 0, ...r }, { status: r.failed === 0 ? 200 : 500 });
        }),
      ),
    },
  },
});
