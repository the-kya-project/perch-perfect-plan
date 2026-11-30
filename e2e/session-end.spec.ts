// The session ending while a signed-in screen is open (backlog 2.6). The
// route guard only runs on a navigation, so a login that died with the
// dashboard open used to leave the reader there with empty bird cards. Now
// they go to sign-in with their place kept, and come back to it after.
//
// The login dies the way it does on a phone that sat idle: the access token
// has expired, the screen comes back to the foreground, and the server turns
// the refresh down (the mock always answers refresh_token_not_found).
import { test, expect, wording, MOCK, trackRequests, expectClean } from "./helpers";

const PASSWORD = "e2e-password-1";

async function signIn(page: import("@playwright/test").Page, locale: string, email: string) {
  await page.locator("#auth-email").fill(email);
  await page.locator("#auth-password").fill(PASSWORD);
  await page.getByRole("button", { name: wording(locale, "auth.signIn"), exact: true }).click();
}

test("a session that ends on an open screen goes to sign-in and back", async ({ page, request, problems, locale_, uniqueEmail }) => {
  const email = uniqueEmail();
  await request.post(`${MOCK}/__seed`, { data: { email, confirmed: true, password: PASSWORD } });

  await page.goto("/auth?mode=signin", { waitUntil: "networkidle" });
  let settled = trackRequests(page);
  await signIn(page, locale_, email);
  await page.waitForURL((u) => u.pathname === "/dashboard", { timeout: 20_000 });
  await settled();
  await page.waitForTimeout(800);

  // The login dies with the dashboard open: no navigation, just the screen
  // coming back to the foreground with an expired token the server won't renew.
  settled = trackRequests(page);
  const ended = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("sb-") && k.endsWith("-auth-token"));
    if (!key) return false;
    const stored = JSON.parse(localStorage.getItem(key)!);
    stored.expires_at = Math.floor(Date.now() / 1000) - 60;
    localStorage.setItem(key, JSON.stringify(stored));
    document.dispatchEvent(new Event("visibilitychange"));
    return true;
  });
  expect(ended, "the signed-in page should have a stored login to end").toBe(true);

  await page.waitForURL((u) => u.pathname === "/auth", { timeout: 20_000 });
  const at = new URL(page.url());
  expect(at.searchParams.get("mode")).toBe("signin");
  expect(at.searchParams.get("redirect"), "sign-in should keep the place").toBe("/dashboard");
  await settled();

  // Signing in again lands back on the screen they were on.
  settled = trackRequests(page);
  await signIn(page, locale_, email);
  await page.waitForURL((u) => u.pathname === "/dashboard", { timeout: 20_000 });
  await settled();
  await page.waitForTimeout(800);

  expectClean(problems, `session ending on an open screen (${locale_})`);
});
