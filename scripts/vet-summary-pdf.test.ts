/**
 * The vet summary PDF (backlog 2.7).
 *
 *   npm run test:vet-summary-pdf
 *
 * Pins src/lib/vetSummaryPdf.tsx and how the vet summary page uses it:
 * - It makes a real PDF in Node (the same code the apps run). The summary
 *   fits a page; the weight log starts on its own page and runs onto more.
 * - Text the built-in PDF font can't draw (an emoji in a note) is left out,
 *   not printed as a wrong glyph; Dutch accents and the summary's punctuation stay.
 * - File names are plain: no accents, spaces or apostrophes.
 * - The page loads the PDF code only on export (a dynamic import), so
 *   @react-pdf/renderer never goes in the main bundle.
 * - The page shows the PDF button in the apps only where the share sheet can
 *   take a PDF, and keeps print on the website.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { VetSummaryDocument, pdfFileName, pdfSafe, type VetPdfData } from "@/lib/vetSummaryPdf";
import { pickShareRoute, type DeviceFacts } from "@/lib/shareFile";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.error(`  FAIL ${name}`); console.error(e); process.exitCode = 1; }
}

function sample(weightCount: number): VetPdfData {
  return {
    title: "Kiwi — vet summary",
    name: "Kiwi",
    species: "Green-cheeked conure",
    generatedLine: "Generated Dec 1, 2026",
    pageSize: "LETTER",
    noneText: "None on file",
    labels: {
      identity: "Identity", weight: "Weight", diet: "Diet", meds: "Meds & health flags",
      flagged: "Flagged for review (last 6 months)", handling: "Handling",
      noFlagged: "No flagged checks in the last 6 months.", seriousGroup: "Concerning items or red triage",
      milderGroup: "Marked \"not sure\" only", appendix: "Appendix: weight history",
      entries: `${weightCount} entries, newest first`, colDate: "Date", colWeight: "Weight",
    },
    identity: [
      { label: "Species", value: "Green-cheeked conure" },
      { label: "Sex", value: "Female (DNA)" },
      { label: "Hatch date", value: null, empty: "Not added" },
      { label: "Microchip", value: null },
    ],
    weightText: "72 g · down 3 g · last weighed Nov 30, 2026",
    dietText: "Pelleted: Harrison's — 1 tbsp @ morning\nNever feed: avocado, chocolate",
    meds: "Medications: Metacam\nDosing: 0.1 ml once a day",
    handling: null,
    flagged: {
      serious: [{
        date: "Nov 28, 2026", triage: "Red", triageTone: "red", status: "unresolved", resolved: false,
        items: [{ question: "Are Kiwi's droppings normal?", answer: "concerning", concerning: true, note: "watery all morning 💧" }],
      }],
      milder: [{
        date: "Nov 12, 2026", triage: "Green", triageTone: "green", status: "resolved Nov 13, 2026", resolved: true,
        items: [{ question: "Is Kiwi eating normally?", answer: "not sure", concerning: false, note: null }],
      }],
    },
    weights: Array.from({ length: weightCount }, (_, i) => ({ when: `Nov ${(i % 28) + 1}, 2026, 8:0${i % 10} AM`, grams: `${70 + (i % 5)} g`, context: i % 3 ? "before meal · logged by owner" : null })),
  };
}

const pageCount = (buf: Buffer) => (buf.toString("latin1").match(/\/Type\s*\/Page(?!s)/g) ?? []).length;

console.log("The PDF");
await check("makes a real PDF: the summary, then the weight log on its own page", async () => {
  const buf = await renderToBuffer(createElement(VetSummaryDocument, { data: sample(5) }) as any);
  assert.equal(buf.subarray(0, 5).toString("latin1"), "%PDF-");
  assert.equal(pageCount(buf), 2);
});
await check("a long weight log runs onto more pages", async () => {
  const buf = await renderToBuffer(createElement(VetSummaryDocument, { data: sample(200) }) as any);
  assert.ok(pageCount(buf) >= 4, `expected 4+ pages, got ${pageCount(buf)}`);
});
await check("A4 and an empty record (no weights, nothing flagged) still make a PDF", async () => {
  const d = sample(0);
  d.pageSize = "A4";
  d.flagged = { serious: [], milder: [] };
  d.weightText = d.dietText = d.meds = null;
  const buf = await renderToBuffer(createElement(VetSummaryDocument, { data: d }) as any);
  assert.equal(buf.subarray(0, 5).toString("latin1"), "%PDF-");
  assert.equal(pageCount(buf), 1, "no weights, no appendix page");
});

console.log("Text and file names");
await check("drops emoji and other scripts, keeps accents and the summary's punctuation", () => {
  assert.equal(pdfSafe("watery all morning 💧"), "watery all morning ");
  assert.equal(pdfSafe("Kiwi’s pootring — “één” · 72 g…"), "Kiwi’s pootring — “één” · 72 g…");
  assert.equal(pdfSafe("鸟 Mango"), " Mango");
});
await check("file names are plain", () => {
  assert.equal(pdfFileName("Kiwi vet summary 2026-12-01"), "kiwi-vet-summary-2026-12-01.pdf");
  assert.equal(pdfFileName("Chloé's dierenartssamenvatting 2026-12-01"), "chloe-s-dierenartssamenvatting-2026-12-01.pdf");
  assert.equal(pdfFileName("💧"), "vet-summary.pdf");
});

console.log("The vet summary page");
const page = readFileSync(new URL("../src/routes/_authenticated/birds/$birdId.vet-summary.tsx", import.meta.url), "utf8");
await check("loads the PDF code only on export", () => {
  assert.ok(page.includes('await import("@/lib/vetSummaryPdf")'), "the dynamic import is gone");
  assert.ok(!/^import\s+(?!type\b)[^;]*["']@\/lib\/vetSummaryPdf["']/m.test(page), "a static import would put the renderer in the page's bundle");
  assert.ok(!/(from|import\()\s*["']@react-pdf\/renderer/.test(page), "the page must not import the renderer itself");
});
await check("keeps print on the website", () => assert.ok(page.includes("window.print()")));

console.log("Where the app shows the PDF button");
const base: DeviceFacts = { platform: "web", nativeApp: false, androidMajor: null, hasMedia: false, hasFileSharer: false, iosDevice: false, canShareWeb: false };
await check("the iOS app shares through the share sheet", () => assert.equal(pickShareRoute({ ...base, platform: "ios", nativeApp: true, iosDevice: true, canShareWeb: true }), "share_sheet"));
await check("the Android app with file-sharer uses Android's share menu", () => assert.equal(pickShareRoute({ ...base, platform: "android", nativeApp: true, hasFileSharer: true }), "native_share"));
await check("an older Android build without it can't share a file, so no button", () => assert.equal(pickShareRoute({ ...base, platform: "android", nativeApp: true }), "download"));

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
