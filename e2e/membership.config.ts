// The membership cards in the iPhone app (e2e/membership.cards.ts, backlog
// 1.25): the Community check's setup, with store billing switched on for this
// run and two app servers, one per layout (JOIN_APPLE_OPTION and
// JOIN_US_LEAD_PRICE are read by the server). Nothing real is reached.
//
//   node e2e/build.mjs && npx playwright test -c e2e/membership.config.ts
import { defineConfig } from "@playwright/test";
import duo from "./duo.config";

const servers = Array.isArray(duo.webServer) ? duo.webServer : [];
const PORT = Number(process.env.E2E_APP_PORT || 4173);
const billing = { VERCEL_ENV: "preview", IAP_ENABLED: "true", BILLING_ENABLED: "true", REVENUECAT_IOS_KEY: "appl_e2e", REVENUECAT_ANDROID_KEY: "goog_e2e", STRIPE_SECRET_KEY: "sk_test_e2e" };
const app = servers[1];

export default defineConfig({
  ...duo,
  testMatch: /membership\.cards\.ts$/,
  projects: [{ name: "membership", use: { browserName: "chromium" } }],
  webServer: [
    servers[0],
    { ...app, env: { ...(app.env ?? {}), ...billing } },
    { ...app, url: `http://127.0.0.1:${PORT + 1}/auth`, env: { ...(app.env ?? {}), ...billing, PORT: String(PORT + 1), JOIN_APPLE_OPTION: "large", JOIN_US_LEAD_PRICE: "yearly" } },
  ],
});
