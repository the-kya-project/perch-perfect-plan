// Shared pieces for the free-user regression check (e2e/free-user/).
import { devices, expect, type Browser, type BrowserContext, type BrowserContextOptions, type Page, type Request } from "@playwright/test";

export const BASE_URL = (process.env.FREE_USER_BASE_URL ?? "").replace(/\/$/, "");
export const EMAIL = process.env.FREE_USER_EMAIL ?? "";
export const PASSWORD = process.env.FREE_USER_PASSWORD ?? "";
const BYPASS = process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? "";

export function requireEnv(): void {
  const missing = [
    !BASE_URL && "FREE_USER_BASE_URL",
    !EMAIL && "FREE_USER_EMAIL",
    !PASSWORD && "FREE_USER_PASSWORD",
  ].filter(Boolean);
  if (missing.length) throw new Error(`Missing env: ${missing.join(", ")}`);
}

/** Vercel previews sit behind Vercel login. One visit with the automation
 *  bypass secret sets a cookie for the preview host only, so the secret is
 *  never sent to Supabase or anywhere else. No-op for production. */
export async function passVercelProtection(context: BrowserContext): Promise<void> {
  if (!/\.vercel\.app$/.test(new URL(BASE_URL).hostname)) return;
  if (!BYPASS) throw new Error("VERCEL_AUTOMATION_BYPASS_SECRET is not set; the preview is behind Vercel login.");
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/?x-vercel-protection-bypass=${encodeURIComponent(BYPASS)}&x-vercel-set-bypass-cookie=samesitenone`);
  await page.close();
}

/** The phone the check runs as (contexts made by hand, not from the config). */
const { defaultBrowserType: _dbt, ...iPhone13 } = devices["iPhone 13"];
export const IPHONE: BrowserContextOptions = iPhone13;

// ── The iPhone Duo (wide) layout ───────────────────────────────────────────
// src/lib/duo.ts turns the side column on from a media query: landscape,
// ≥848 wide, ≥500 tall, touch only. Same size as e2e/duo.screens.ts.
export const DUO: BrowserContextOptions = {
  viewport: { width: 951, height: 669 },
  screen: { width: 951, height: 669 },
  isMobile: true,
  hasTouch: true,
};

export async function newContext(browser: Browser, opts: BrowserContextOptions = {}): Promise<BrowserContext> {
  const context = await browser.newContext({ baseURL: BASE_URL, serviceWorkers: "block", locale: "en-US", timezoneId: "America/New_York", ...opts });
  await passVercelProtection(context);
  return context;
}

// ── Flock code must never load for a free account ──────────────────────────
// The community's own chunks: Flock*-* components (except FlockHealthDuo,
// the care app's all-birds health view), SpacesSheet-*, and every flock.*
// route chunk (flock-*, flock.you.edit-*, flock.members.$userId-*, ...).
const FLOCK_CHUNK = /\/assets\/(?!FlockHealthDuo)(Flock\w+|SpacesSheet|Library(?:Parts|Filters)|AdminOnly|admin\.library\w*(\.[\w$-]+)*|flock\w*(\.[\w$-]+)*)-[\w-]+\.js(\?|$)/;
// Flock-only RPCs. flock_enabled is the gate itself and is allowed.
const FLOCK_RPC = /\/rest\/v1\/rpc\/(founding_status|admin_founding_claims|is_flock_member|admin_grant_entitlement|admin_revoke_entitlement|admin_set_flock_ui|admin_set_flock_opens_at|flock_visible_birds|flock_member_profile|flock_chapter|flock_chapter_members|flock_my_setup|flock_library_search|flock_library_search_many|flock_library_resource|flock_library_series|flock_library_series_detail|flock_library_series_id|flock_my_access|flock_agree|flock_join|admin_set_flock_members_open)\b/;
const FLOCK_TABLE = /\/rest\/v1\/(flock_settings|flock_profiles|flock_shown_birds|member_profiles|regions|entitlements|user_roles|founding_claims|library_resources|library_videos|flock_agreements)\b|\/storage\/v1\/object\/(?:sign\/|authenticated\/|public\/)?flock-library\//;

export type FlockLeak = { url: string; why: string };

/** Records any Flock chunk, RPC or table request the context makes. */
export function watchForFlock(context: BrowserContext): FlockLeak[] {
  const leaks: FlockLeak[] = [];
  context.on("request", (req: Request) => {
    const url = req.url();
    if (FLOCK_CHUNK.test(url)) leaks.push({ url, why: "Flock code chunk downloaded" });
    else if (FLOCK_RPC.test(url)) leaks.push({ url, why: "Flock RPC called" });
    else if (FLOCK_TABLE.test(url)) leaks.push({ url, why: "Flock table read" });
  });
  return leaks;
}

/** Starts listening for the app's own flock_enabled() call; await the result
 *  after the navigation that triggers it. */
export function nextFlockGate(page: Page): Promise<unknown> {
  return page
    .waitForResponse((r) => /\/rest\/v1\/rpc\/flock_enabled\b/.test(r.url()) && r.request().method() === "POST", { timeout: 45_000 })
    .then((r) => r.json());
}

// ── Getting around ─────────────────────────────────────────────────────────
/** The forest "Open in the Kya & Co. app" strip on iPhone browsers: dismiss
 *  it (never tap Open, which goes to the App Store). Session-only. */
export async function dismissOpenInApp(page: Page): Promise<void> {
  const notNow = page.getByRole("button", { name: "Not now", exact: true });
  if (await notNow.isVisible().catch(() => false)) await notNow.click();
}

/** The first-run welcome layer on Home (OwnerOnboarding: a full-screen,
 *  fixed .setup-frame; pages use .setup-frame too, so match the fixed overlay
 *  only). It appears only after it has checked the account's birds and
 *  profile, so wait for it, then close it with its X. An account that has
 *  already seen it never gets it (waits `timeout`, then carries on). */
export async function closeWelcome(page: Page, timeout = 15_000): Promise<void> {
  const frame = page.locator(".setup-frame.fixed.inset-0");
  const shown = await frame.first().waitFor({ state: "visible", timeout }).then(() => true, () => false);
  if (!shown) return;
  await frame.first().getByRole("button", { name: "Close", exact: true }).first().click();
  await expect(frame).toHaveCount(0);
}

export async function signIn(page: Page): Promise<void> {
  await page.goto("/auth?mode=signin");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.locator("#auth-email").fill(EMAIL);
  await page.locator("#auth-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/dashboard(\?|$)/, { timeout: 60_000 });
}

/** The care tabs, and nothing else, in a nav. */
export async function expectOnlyCareTabs(nav: ReturnType<Page["locator"]>): Promise<void> {
  await expect(nav).toBeVisible();
  const links = nav.getByRole("link");
  await expect(links.filter({ hasText: /^Home$/ })).toHaveCount(1);
  await expect(links.filter({ hasText: /^Sits$/ })).toHaveCount(1);
  await expect(links.filter({ hasText: /^Health$/ })).toHaveCount(1);
  await expect(links.filter({ hasText: /^Explore$/ })).toHaveCount(1);
  await expect(links).toHaveCount(4);
  await expect(nav.locator('[data-coach="owner-tab-flock"]')).toHaveCount(0);
  await expect(nav.getByText("Community", { exact: true })).toHaveCount(0);
  await expect(nav.locator('a[href^="/flock"]')).toHaveCount(0);
}

// ── Production: block every write ──────────────────────────────────────────
export type Blocked = { method: string; url: string };

/** Lets only reads through. Allowed: GET/HEAD/OPTIONS anywhere except
 *  analytics; password sign-in and session refresh (/auth/v1/token); and the
 *  flock_enabled() RPC (stable, read-only). Everything else that could change
 *  something is aborted before it leaves the browser: REST inserts, updates
 *  and deletes, every other RPC, Edge Functions, the app's POST server
 *  functions and hooks, sign-out, and analytics (PostHog via /ingest). */
export async function blockAllWrites(context: BrowserContext): Promise<Blocked[]> {
  const blocked: Blocked[] = [];
  await context.route("**/*", async (route) => {
    const req = route.request();
    const method = req.method();
    const url = new URL(req.url());
    const read = method === "GET" || method === "HEAD" || method === "OPTIONS";
    const note = () => blocked.push({ method, url: `${url.origin}${url.pathname}` });

    if (url.pathname.startsWith("/ingest") || /posthog/.test(url.hostname)) { note(); return route.abort(); }
    if (read) return route.continue();
    if (url.hostname.endsWith(".supabase.co")) {
      if (url.pathname === "/auth/v1/token") return route.continue();
      if (url.pathname === "/rest/v1/rpc/flock_enabled") return route.continue();
    }
    note();
    return route.abort();
  });
  return blocked;
}

/** "YYYY-MM-DD", n days from today in New York (the browser's time zone). */
export function dayFromToday(n: number): string {
  const d = new Date(Date.now() + n * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

// ── The library's data, read directly ──────────────────────────────────────
/** The staging check fixture (supabase/staging/free-user.sql): one published
 *  resource with a PDF, so "no rows" means RLS said no, not "nothing there". */
export const LIBRARY_FIXTURE = { id: "5ea9f6a1-0000-4000-8000-00000000f1b1", pdf: "files/5ea9f6a1-0000-4000-8000-00000000f1b2.pdf" };

export type DirectRead = { what: string; status: number; rows: number | null; body: string };

/** Asks Supabase directly (outside the app, the way someone poking at the API
 *  would) for the library's rows and files, as this signed-in account and as
 *  nobody. `supabaseUrl` and `apikey` come from the app's own requests. */
export async function readLibraryDirectly(supabaseUrl: string, apikey: string, token: string | null): Promise<DirectRead[]> {
  const headers: Record<string, string> = { apikey, "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const call = async (what: string, path: string, init: RequestInit = {}): Promise<DirectRead> => {
    const r = await fetch(`${supabaseUrl}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) } });
    const body = await r.text();
    let rows: number | null = null;
    try { const j = JSON.parse(body); if (j === null) rows = 0; else if (Array.isArray(j)) rows = j.length; else if (j && typeof j === "object" && ("signedURL" in j || "signedUrl" in j)) rows = 1; } catch { /* not JSON */ }
    return { what, status: r.status, rows, body: body.slice(0, 200) };
  };
  return Promise.all([
    call("table: every row", "/rest/v1/library_resources?select=id,title,status"),
    call("table: the fixture", `/rest/v1/library_resources?select=id&id=eq.${LIBRARY_FIXTURE.id}`),
    call("search", "/rest/v1/rpc/flock_library_search", { method: "POST", body: "{}" }),
    // Several types and subjects (20261129073000_flock_library_search_many).
    call("search, several filters", "/rest/v1/rpc/flock_library_search_many", { method: "POST", body: JSON.stringify({ p_types: ["guide", "checklist", "video", "link"], p_sort: "newest" }) }),
    call("one resource", "/rest/v1/rpc/flock_library_resource", { method: "POST", body: JSON.stringify({ p_id: LIBRARY_FIXTURE.id }) }),
    // Library videos (20261129003000_flock_library_videos): a series, and the
    // uploads table, which no app user can read at all.
    call("a series", "/rest/v1/rpc/flock_library_series", { method: "POST", body: JSON.stringify({ p_name: "Free-user check" }) }),
    call("table: library videos", "/rest/v1/library_videos?select=uid"),
    // Series records and chapters (20261129120000_flock_library_series_chapters).
    call("table: series", "/rest/v1/library_series?select=id,title"),
    call("table: chapters", "/rest/v1/library_chapters?select=id,title"),
    call("a series page", "/rest/v1/rpc/flock_library_series_detail", { method: "POST", body: JSON.stringify({ p_id: LIBRARY_FIXTURE.id }) }),
    call("a series by name", "/rest/v1/rpc/flock_library_series_id", { method: "POST", body: JSON.stringify({ p_name: "Free-user check" }) }),
    call("sign the PDF", `/storage/v1/object/sign/flock-library/${LIBRARY_FIXTURE.pdf}`, { method: "POST", body: JSON.stringify({ expiresIn: 60 }) }),
    call("download the PDF", `/storage/v1/object/authenticated/flock-library/${LIBRARY_FIXTURE.pdf}`),
    call("list the bucket", "/storage/v1/object/list/flock-library", { method: "POST", body: JSON.stringify({ prefix: "files", limit: 100 }) }),
  ]);
}

/** Nothing came back: an error status, or an empty list. */
export function gotNothing(r: DirectRead): boolean {
  if (r.status >= 400) return true;
  return r.status < 300 && r.rows === 0;
}
