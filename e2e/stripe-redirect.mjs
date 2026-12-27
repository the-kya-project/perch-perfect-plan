// Loaded into the app server for e2e/checkout.config.ts (node --import): every
// request it would make to api.stripe.com goes to e2e/stripe-mock-server.mjs
// instead. The app's own code is untouched and knows nothing of it.
import http from "node:http";
import https from "node:https";
import { syncBuiltinESMExports } from "node:module";

const port = Number(process.env.MOCK_STRIPE_PORT || 54401);
const real = https.request;
https.request = function request(options, ...rest) {
  if (options?.host !== "api.stripe.com") return real.call(this, options, ...rest);
  const { agent: _agent, ciphers: _ciphers, ...o } = options;
  const req = http.request({ ...o, protocol: "http:", host: "127.0.0.1", port, agent: new http.Agent() }, ...rest);
  // Stripe's library waits for the secure handshake before it sends.
  req.once("socket", (s) => s.once("connect", () => setImmediate(() => s.emit("secureConnect"))));
  return req;
};
syncBuiltinESMExports();
