// Saving through a dropped connection, on the real screens: the journal's "Add
// an entry", the daily check and its weight. The rules are pinned by
// scripts/save-retry.test.ts; this checks what the owner sees and what's sent.
import type { Page } from "@playwright/test";
import { test, expect, wording, MOCK } from "./helpers";
import { mockDuo } from "./duo-mock";
import { duoFixture, ECHO_ID } from "./duo-fixture";

type Fault = "ok" | "lost_request" | "lost_reply";

/** A stand-in table that refuses an id it already has, and drops on cue. */
async function table(page: Page, name: string, faults: Fault[], readBack?: any[]) {
  const rows = new Map<string, any>();
  const sent: any[] = [];
  await page.route(`${MOCK}/rest/v1/${name}**`, async (route) => {
    const req = route.request();
    if (req.method() !== "POST" && req.method() !== "PATCH") return route.fallback();
    const headers = { "access-control-allow-origin": "*" };
    const fault = faults.shift() ?? "ok";
    const body = req.postDataJSON();
    if (req.method() === "POST") sent.push(body);
    if (fault === "lost_request") return route.abort("connectionreset");
    const id = req.method() === "POST" ? body.id : new URL(req.url()).searchParams.get("id")!.replace("eq.", "");
    const taken = req.method() === "POST" && rows.has(id);
    if (!taken) {
      rows.set(id, { ...rows.get(id), ...body });
      const now = new Date().toISOString();
      readBack?.splice(0, readBack.length, ...[...rows.values()].map((r) => ({ created_at: now, measured_at: now, ...r })));
    }
    if (fault === "lost_reply") return route.abort("connectionreset");
    if (taken) return route.fulfill({ status: 409, headers, json: { code: "23505", message: `duplicate key value violates unique constraint "${name}_pkey"`, details: null, hint: null } });
    return route.fulfill({ status: req.method() === "POST" ? 201 : 200, headers, json: { id } });
  });
  return { rows, sent };
}

async function savedErrors(page: Page) {
  const out: any[] = [];
  await page.route(`${MOCK}/rest/v1/save_errors**`, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    out.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, headers: { "access-control-allow-origin": "*" }, body: "" });
  });
  return out;
}

test("journal: two drops keep the text and say why; an edit then Save keeps one entry", async ({ page, context, baseURL, locale_ }) => {
  const fx = duoFixture(baseURL!);
  for (const p of fx.tables.profiles) p.locale = locale_;
  await mockDuo(context, fx);
  const errors = await savedErrors(page);
  // The first request is saved but its reply is lost; the retry never arrives.
  const journal = await table(page, "journal_entries", ["lost_reply", "lost_request"]);
  await page.goto(`/birds/${ECHO_ID}/journal`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: wording(locale_, "birdJournal.addAnEntry") }).first().click();
  await page.locator("#journal-title").fill("Started wing molt");
  await page.locator("#journal-body").fill("Left side first");
  const save = page.getByRole("button", { name: wording(locale_, "birdJournal.save"), exact: true });
  await save.click();

  await expect(page.getByText(wording(locale_, "dbError.network"))).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: test.info().outputPath("journal-drop.png") });
  await expect(page.locator("#journal-title")).toHaveValue("Started wing molt");
  await expect(page.locator("#journal-body")).toHaveValue("Left side first");
  expect(journal.sent.map((r) => r.id)).toEqual([journal.sent[0].id, journal.sent[0].id]);
  await expect.poll(() => errors.map((e) => [e.category, e.target, e.operation])).toEqual([["network", "journal_entries", "write"]]);

  await page.locator("#journal-body").fill("Left side first, eating well");
  // By keyboard: the message sits over the button for a few seconds.
  await save.press("Enter");
  await expect(page.locator("#journal-title")).toBeHidden({ timeout: 10_000 });
  expect([...journal.rows.values()].map((r) => r.body)).toEqual(["Left side first, eating well"]);
});

test("health check: one drop goes unnoticed; a weight that doesn't save is recorded once", async ({ page, context, baseURL, locale_ }) => {
  const fx = duoFixture(baseURL!);
  for (const p of fx.tables.profiles) p.locale = locale_;
  fx.tables.daily_logs = [];
  fx.tables.weight_entries = [];
  await mockDuo(context, fx);
  const errors = await savedErrors(page);
  const checks = await table(page, "daily_logs", ["lost_reply"], fx.tables.daily_logs);
  const weights = await table(page, "weight_entries", ["lost_request", "lost_request"], fx.tables.weight_entries);
  await page.goto("/check", { waitUntil: "networkidle" });
  const box = page.locator(`#dc-g-${ECHO_ID}`);
  await box.fill("410"); // the first bird opens by itself
  await page.locator("section", { has: box }).last().getByRole("button").last().press("Enter");

  await expect(page.getByText(wording(locale_, "dailyCheck.weightFailed"))).toBeVisible({ timeout: 10_000 });
  expect(checks.rows.size).toBe(1);
  await expect.poll(() => errors.map((e) => [e.category, e.target])).toEqual([["network", "weight_entries"]]);

  // The check moves the bird to "Done today"; the typed weight stays, and
  // Save again sends the same row.
  await page.waitForTimeout(800);
  await expect(box).toHaveValue("410");
  await page.getByRole("button", { name: wording(locale_, "dailyCheck.retryWeight"), exact: true }).press("Enter");
  await expect(box).toBeHidden({ timeout: 10_000 });
  expect(weights.sent.length).toBe(3);
  expect([...weights.rows.values()].map((r) => r.grams)).toEqual([410]);
});
