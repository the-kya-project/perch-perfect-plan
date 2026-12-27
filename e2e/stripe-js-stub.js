// Stand-in for https://js.stripe.com, for e2e/checkout.screens.ts: plain boxes
// where Stripe draws its card fields and wallet buttons. The wallets it says
// it has come from window.__wallets. Card 4000000000000002 is declined.
(() => {
  const answer = (path, body) => fetch(`http://127.0.0.1:${window.__stripePort}${path}`, { method: "POST", body: JSON.stringify(body) });
  const box = "width:100%;box-sizing:border-box;border:1px solid #8a8a90;border-radius:10px;padding:12px;font:16px 'DM Sans',sans-serif;color:#1a1a1a;background:#fff";
  window.Stripe = (key, options) => {
    window.__stripe = { key, options, groups: [], confirms: [] };
    const confirm = async ({ clientSecret, confirmParams }) => {
      window.__stripe.confirms.push({ clientSecret, returnUrl: confirmParams.return_url });
      const number = document.querySelector("[data-stub=number]")?.value.replace(/\s/g, "") ?? "";
      if (number === "4000000000000002") return { error: { type: "card_error", code: "card_declined", decline_code: "generic_decline" } };
      if (number === "4000000000009995") return { error: { type: "card_error", code: "card_declined", decline_code: "insufficient_funds" } };
      await answer("/__confirm", { reference: clientSecret.split("_secret")[0] });
      return {};
    };
    return {
      confirmSetup: confirm, confirmPayment: confirm,
      elements(groupOptions) {
        const group = { options: groupOptions, updates: [] };
        window.__stripe.groups.push(group);
        let kind;
        return {
          update: (o) => group.updates.push(o),
          submit: async () => (kind === "payment" && !document.querySelector("[data-stub=number]").value ? { error: { type: "validation_error", code: "incomplete_number" } } : {}),
          create(type, elementOptions) {
            kind = type;
            group.element = elementOptions;
            const on = {};
            let node;
            return {
              on: (event, fn) => { on[event] = fn; },
              destroy: () => { if (node) node.textContent = ""; },
              mount(target) {
                node = target;
                if (type === "payment") {
                  const label = "display:block;font:500 14px 'DM Sans',sans-serif;margin:0 0 4px";
                  node.innerHTML = `<label style="${label}">Card number<input data-stub="number" inputmode="numeric" placeholder="1234 1234 1234 1234" style="${box};margin-top:4px"></label><div style="display:flex;gap:12px;margin-top:12px"><label style="${label};flex:1">Expiration date<input placeholder="MM / YY" style="${box};margin-top:4px"></label><label style="${label};flex:1">Security code<input placeholder="CVC" style="${box};margin-top:4px"></label></div>`;
                  setTimeout(() => on.ready?.({}), 50);
                  return;
                }
                const apple = elementOptions.paymentMethods.applePay !== "never";
                const has = (window.__wallets ?? []).includes(apple ? "apple" : "google");
                if (has) {
                  node.innerHTML = `<button type="button" data-stub="${apple ? "apple" : "google"}" style="width:100%;height:54px;border:0;border-radius:27px;background:#000;color:#fff;font:600 17px 'DM Sans',sans-serif">Stripe's ${apple ? "Apple Pay" : "Google Pay"} button goes here</button>`;
                  node.firstChild.addEventListener("click", () => on.click({ resolve: (o) => { group.resolved = o; on.confirm({ paymentFailed: () => {} }); } }));
                }
                setTimeout(() => on.ready?.({ availablePaymentMethods: has ? { [apple ? "applePay" : "googlePay"]: true } : undefined }), 60);
              },
            };
          },
        };
      },
    };
  };
})();
