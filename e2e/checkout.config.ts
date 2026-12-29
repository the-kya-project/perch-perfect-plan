// Our own checkout page and Your account (e2e/checkout.screens.ts and
// e2e/account.screens.ts, backlog 1.25 steps 3 and 4) and joining on the
// website (e2e/join.screens.ts): the
// Community check's setup with web billing switched on for this run, and the
// app server's Stripe calls answered by e2e/stripe-mock-server.mjs. Nothing
// real is reached and no key is real.
//
//   node e2e/build.mjs && npx playwright test -c e2e/checkout.config.ts
import { defineConfig } from "@playwright/test";
import duo from "./duo.config";

const servers = Array.isArray(duo.webServer) ? duo.webServer : [];
const STRIPE = Number(process.env.MOCK_STRIPE_PORT || 54401);
const PORT = Number(process.env.E2E_APP_PORT || 4173);
const app = servers[1];
const KEYS = {
  STRIPE_SECRET_KEY: "sk_test_e2e", STRIPE_PUBLISHABLE_KEY: "pk_test_e2e",
  STRIPE_PRICE_FLOCK_YEARLY: "price_annual", STRIPE_PRICE_FLOCK_MONTHLY: "price_monthly", STRIPE_PRICE_CREW_YEARLY: "price_crew_annual", STRIPE_PRICE_CREW_MONTHLY: "price_crew_monthly", STRIPE_PRICE_FLOCK_FOUNDING: "price_founding",
};

export default defineConfig({
  ...duo,
  testMatch: /(checkout\.screens|account\.screens|join\.screens)\.ts$/,
  projects: [{ name: "checkout", use: { browserName: "chromium" } }],
  webServer: [
    servers[0],
    { command: "node e2e/stripe-mock-server.mjs", url: `http://127.0.0.1:${STRIPE}/__health`, env: { MOCK_STRIPE_PORT: String(STRIPE) }, reuseExistingServer: false, cwd: ".." },
    { ...app, env: {
      ...(app.env ?? {}), VERCEL_ENV: "preview", BILLING_ENABLED: "true", MOCK_STRIPE_PORT: String(STRIPE), NODE_OPTIONS: "--import ./e2e/stripe-redirect.mjs",
      ...KEYS,
    } },
    // The same app with the membership cards switched on in a browser.
    { ...app, url: `http://127.0.0.1:${PORT + 1}/auth`, env: {
      ...(app.env ?? {}), VERCEL_ENV: "preview", BILLING_ENABLED: "true", JOIN_WEB_CARDS: "on", PORT: String(PORT + 1), MOCK_STRIPE_PORT: String(STRIPE), NODE_OPTIONS: "--import ./e2e/stripe-redirect.mjs",
      ...KEYS,
    } },
  ],
});
