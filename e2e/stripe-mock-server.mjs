// Stand-in for api.stripe.com, for e2e/checkout.screens.ts only. The app
// server's own Stripe calls arrive here (e2e/stripe-redirect.mjs), so the real
// checkout code runs from end to end with nothing real reached. It remembers
// customers' subscriptions and saved cards until the test clears it.
//   PUT  /__reset     { subscriptions?, invoices?, keepsTrial?, missingPrices?, noShortcuts? }   start afresh
//   GET  /__state                                  what was asked for
//   POST /__confirm   { reference, wallet? }       the stand-in card form was accepted
//   POST /__sub       { id, ... }                 what a member did on Stripe's page
import http from "node:http";

const port = Number(process.env.MOCK_STRIPE_PORT || 54401);
const PRICES = { price_founding: 1500, price_annual: 30000, price_monthly: 3000, price_crew_annual: 43900, price_crew_monthly: 4500 };
const CARD = { id: "pm_e2e", object: "payment_method", type: "card", card: { brand: "visa", last4: "4242" } };
const PROMOS = {
  KIWI: { id: "promo_kiwi", percent_off: 20, duration: "once" },
  YEARLY50: { id: "promo_yearly", amount_off: 5000, currency: "usd", duration: "once", minimum: 10000 },
};
let world;
const reset = (o = {}) => { world = { subs: o.subscriptions ?? [], invoices: o.invoices ?? [], keepsTrial: o.keepsTrial ?? true, missingPrices: o.missingPrices ?? [], noShortcuts: !!o.noShortcuts, setups: {}, calls: [], n: 0 }; };
reset();

/** a[b][0]=c → { a: { b: { 0: c } } } */
function parse(text) {
  const out = {};
  for (const [k, v] of new URLSearchParams(text)) {
    const path = k.replace(/\]/g, "").split("[");
    let at = out;
    path.forEach((key, i) => { if (i === path.length - 1) at[key] = v; else at = at[key] ??= {}; });
  }
  return out;
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" });
    res.end(JSON.stringify(body));
  };
  let text = "";
  req.on("data", (d) => { text += d; });
  req.on("end", () => {
    const p = url.pathname;
    if (req.method === "OPTIONS") return send(200, {});
    if (p === "/__health") return send(200, { ok: true });
    if (p === "/__reset") { reset(JSON.parse(text || "{}")); return send(200, { ok: true }); }
    if (p === "/__state") return send(200, world);
    if (p === "/__confirm") {
      const { reference } = JSON.parse(text);
      if (world.setups[reference]) Object.assign(world.setups[reference], { status: "succeeded", payment_method: "pm_e2e" });
      const sub = world.subs.find((s) => s.id === reference);
      if (sub) sub.status = "active";
      return send(200, { ok: true });
    }
    if (p === "/__sub") {
      const o = JSON.parse(text);
      Object.assign(world.subs.find((s) => s.id === o.id), o);
      return send(200, { ok: true });
    }
    if (p === "/portal") {
      res.writeHead(200, { "content-type": "text/html" });
      return res.end(`<h1>Stand-in for Stripe's page</h1><a id="back" href="${url.searchParams.get("to")}">Return</a>`);
    }
    const body = parse(text);
    if (req.method !== "GET") world.calls.push({ method: req.method, path: p, body });
    const now = Math.floor(Date.now() / 1000);
    const list = (data) => send(200, { object: "list", data, has_more: false, url: p });
    const id = p.split("/")[3];

    if (p.startsWith("/v1/prices/") && world.missingPrices.includes(id)) return send(404, { error: { type: "invalid_request_error", code: "resource_missing", message: `No such price: '${id}'` } });
    if (p.startsWith("/v1/prices/")) return send(200, { id, object: "price", active: true, currency: "usd", unit_amount: PRICES[id], product: "prod_e2e" });
    if (p === "/v1/promotion_codes") {
      const code = (url.searchParams.get("code") ?? "").toUpperCase();
      const c = PROMOS[code];
      return list(c ? [{ id: c.id, object: "promotion_code", code, active: true, customer: null,
        restrictions: { first_time_transaction: false, minimum_amount: c.minimum ?? null, minimum_amount_currency: null },
        promotion: { type: "coupon", coupon: { id: `c_${code}`, valid: true, percent_off: c.percent_off ?? null, amount_off: c.amount_off ?? null, currency: c.currency ?? null, duration: c.duration, duration_in_months: null } } }] : []);
    }
    if (p === "/v1/setup_intents" && req.method === "POST") {
      const sid = `seti_e2e${++world.n}`;
      world.setups[sid] = { id: sid, object: "setup_intent", status: "requires_payment_method", created: now, customer: body.customer, payment_method: null, metadata: body.metadata ?? {}, client_secret: `${sid}_secret_e2e` };
      return send(200, world.setups[sid]);
    }
    if (p.startsWith("/v1/setup_intents/")) return send(200, world.setups[id]);
    if (p === "/v1/subscriptions" && req.method === "GET") return list(world.subs.map((s) => ({ ...s, items: { data: (s.items?.data ?? []).map((i) => ({ ...i, price: { ...i.price, unit_amount: PRICES[i.price.id] } })) }, ...(s.default_payment_method === "pm_e2e" ? { default_payment_method: CARD } : {}) })));
    if (p === "/v1/subscriptions" && req.method === "POST") {
      const sid = `sub_e2e${++world.n}`;
      const price = body.items[0].price;
      const sub = {
        id: sid, object: "subscription", customer: body.customer, created: now, metadata: body.metadata ?? {}, trial_end: body.trial_end ? Number(body.trial_end) : null,
        status: body.payment_behavior === "default_incomplete" ? "incomplete" : body.trial_end ? "trialing" : "active", default_payment_method: body.default_payment_method ?? null,
        cancel_at_period_end: false, cancel_at: null, canceled_at: null, start_date: now,
        items: { object: "list", data: [{ id: "si_1", price: { id: price, unit_amount: PRICES[price] }, current_period_start: now, current_period_end: Number(body.trial_end ?? now + (/annual/.test(price) ? 365 : 30) * 86400) }] },
        latest_invoice: { id: "in_1", object: "invoice", confirmation_secret: { client_secret: `${sid}_secret_e2e`, type: "payment_intent" } },
      };
      world.subs.unshift(sub);
      return send(200, sub);
    }
    if (p.startsWith("/v1/subscriptions/")) {
      const sub = world.subs.find((s) => s.id === id);
      if (req.method === "DELETE") sub.status = "incomplete_expired";
      if (req.method === "POST") {
        if (sub.refuses) return send(400, { error: { type: "invalid_request_error", message: "e2e: refused" } });
        if (body.cancel_at_period_end === "false" || body.cancel_at === "") Object.assign(sub, { cancel_at_period_end: false, cancel_at: null });
        // The next charge moved past a gift (src/lib/freeTime.ts).
        if (body.trial_end) {
          Object.assign(sub, { status: "trialing", trial_end: Number(body.trial_end) });
          sub.items.data[0].current_period_end = Number(body.trial_end);
        }
      }
      return send(200, sub);
    }
    if (p === "/v1/invoices" && req.method === "GET") return list(world.invoices);
    if (p === "/v1/invoices/create_preview") {
      const sub = world.subs.find((s) => s.id === body.subscription);
      return send(200, { object: "invoice", amount_due: sub.next ?? PRICES[sub.items.data[0].price.id], currency: "usd" });
    }
    if (p === "/v1/billing_portal/configurations") {
      if (req.method === "POST") return send(200, { id: "bpc_founders", object: "billing_portal.configuration", is_default: false, metadata: body.metadata, features: { subscription_update: { enabled: body.features.subscription_update.enabled === "true" } } });
      return list([{ id: "bpc_e2e", object: "billing_portal.configuration", is_default: true, metadata: {}, features: {
        customer_update: { enabled: false, allowed_updates: [] }, invoice_history: { enabled: true }, payment_method_update: { enabled: true },
        subscription_cancel: { enabled: true, mode: "at_period_end", proration_behavior: "none", cancellation_reason: { enabled: false, options: [] } },
        subscription_update: { enabled: true, trial_update_behavior: world.keepsTrial ? "continue_trial" : "end_trial" },
      } }]);
    }
    if (p === "/v1/billing_portal/sessions" && world.noShortcuts && body.flow_data) return send(400, { error: { type: "invalid_request_error", message: "e2e: no such flow" } });
    if (p === "/v1/billing_portal/sessions") return send(200, { id: "bps_e2e", object: "billing_portal.session", url: `http://127.0.0.1:${port}/portal?to=${encodeURIComponent(body.return_url)}` });
    if (p.startsWith("/v1/customers")) return send(200, { id: "cus_e2e", object: "customer", metadata: {}, invoice_settings: {} });
    console.error(`[stripe-mock] not mocked: ${req.method} ${p}`);
    send(404, { error: { type: "invalid_request_error", message: `not mocked: ${p}` } });
  });
}).listen(port, "127.0.0.1", () => console.log(`[stripe-mock] on ${port}`));
