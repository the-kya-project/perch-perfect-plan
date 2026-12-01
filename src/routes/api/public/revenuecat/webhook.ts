/**
 * RevenueCat webhook for Flock memberships bought in the apps:
 * POST /api/public/revenuecat/webhook (backlog 1.22, switched off).
 *
 *   503  IAP_ENABLED and BILLING_ENABLED aren't both "true", or a secret isn't
 *        set: nothing is read or written, and RevenueCat retries later.
 *   401  the Authorization header isn't REVENUECAT_WEBHOOK_SECRET.
 *   500  a RevenueCat or database error, so RevenueCat retries.
 *
 * Every membership event re-reads the subscriber and writes its Flock
 * subscriptions (storeWebhook.ts). Production-environment events are refused
 * while store billing is sandbox only (STORE_SANDBOX_ONLY).
 */
import { createFileRoute } from "@tanstack/react-router";
import { withErrorTelemetry } from "@/lib/errorTelemetry";
import { storeBillingEnabled } from "@/lib/storeBilling";
import { handleStoreEvent, webhookAuthorized } from "@/lib/storeWebhook";

const json = (body: unknown, status = 200) => Response.json(body, { status });

export const Route = createFileRoute("/api/public/revenuecat/webhook")({
  server: {
    handlers: {
      POST: withErrorTelemetry("/api/public/revenuecat/webhook", async ({ request }) => {
        if (!storeBillingEnabled(process.env)) return json({ ok: false, error: "store billing is switched off" }, 503);
        const secret = process.env.REVENUECAT_WEBHOOK_SECRET;
        if (!secret || !process.env.REVENUECAT_SECRET_KEY) return json({ ok: false, error: "RevenueCat secrets not configured" }, 503);
        if (!webhookAuthorized(request.headers.get("authorization"), secret)) return json({ ok: false, error: "unauthorized" }, 401);
        let body: { event?: unknown };
        try { body = (await request.json()) as { event?: unknown }; } catch { return json({ ok: false, error: "bad body" }, 400); }
        const { storeDeps } = await import("@/lib/storeWebhook.server");
        const result = await handleStoreEvent(body.event as never, await storeDeps());
        return json({ ok: true, ...result });
      }),
    },
  },
});
