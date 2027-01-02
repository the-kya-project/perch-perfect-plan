// Bird photos in the Flock: what other members get has no location or camera
// details, whatever kind of file it was, and the owner's file is only read.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { cleanPhoto } from "@/lib/photoClean";
import { removeFlockCopies, safeBirdPhoto, safeBirdPhotos } from "@/lib/flockBirdPhoto.server";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) { await fn(); passed++; console.log(`  ok   ${name}`); }
const text = (s: string) => [...Buffer.from(s, "latin1")];
const SECRETS = ["GPS", "iPhone", "52.3702", "Canon", "photoshop"];
const clean = (b: Uint8Array) => SECRETS.every((s) => !Buffer.from(b).includes(s));

// Real pictures, two colors side by side, made by a real browser.
const browser = await chromium.launch();
const page = await browser.newPage();
const draw = (type: string) => page.evaluate((t) => {
  const c = document.createElement("canvas"); c.width = 60; c.height = 30;
  const x = c.getContext("2d")!; x.fillStyle = "#e02020"; x.fillRect(0, 0, 30, 30); x.fillStyle = "#2040e0"; x.fillRect(30, 0, 30, 30);
  return c.toDataURL(t, 0.9).split(",")[1];
}, type);
const look = (b: Uint8Array, type: string) => page.evaluate(async ([d, t]) => {
  const im = await createImageBitmap(await (await fetch(`data:${t};base64,${d}`)).blob(), { imageOrientation: "from-image" } as ImageBitmapOptions);
  const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d")!; x.drawImage(im, 0, 0);
  return [im.width, im.height, [...x.getImageData(5, 5, 1, 1).data], [...x.getImageData(im.width - 5, im.height - 5, 1, 1).data]];
}, [Buffer.from(b).toString("base64"), type]);
const made = async (type: string) => new Uint8Array(Buffer.from(await draw(type), "base64"));

const seg = (m: number, p: number[]) => [0xff, m, (p.length + 2) >> 8, (p.length + 2) & 255, ...p];
/** An EXIF block with an orientation, a camera name and a place in it. */
const exif = (way: number) => seg(0xe1, [...text("Exif\0\0"), ...text("II"), 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, way, 0, 0, 0, 0, 0, 0, 0, ...text("iPhone GPS 52.3702")]);
const jpeg = await made("image/jpeg");
const withDetails = (way: number) => new Uint8Array([0xff, 0xd8, ...exif(way), ...seg(0xe2, text("MPF GPS")), ...seg(0xed, text("photoshop")), ...seg(0xfe, text("Canon")), ...jpeg.subarray(2),
  // After the picture ends, as phones add: a second picture with its own details.
  0xff, 0xd8, ...exif(1), 0xff, 0xd9]);

await check("a JPEG: every detail goes, a second picture tacked on after it too, and it looks the same", async () => {
  const dirty = withDetails(1), before = Buffer.from(dirty).toString("hex");
  const out = cleanPhoto(dirty)!;
  assert.ok(!clean(dirty) && clean(out.bytes));
  assert.deepEqual(await look(out.bytes, "image/jpeg"), await look(jpeg, "image/jpeg"));
  assert.equal(Buffer.from(dirty).toString("hex"), before, "the bytes it was given aren't touched");
});
await check("a JPEG taken sideways or upside down still shows the right way up", async () => {
  for (const way of [2, 3, 4, 5, 6, 7, 8]) {
    const dirty = withDetails(way), out = cleanPhoto(dirty)!;
    assert.ok(clean(out.bytes));
    assert.deepEqual(await look(out.bytes, "image/jpeg"), await look(dirty, "image/jpeg"), `way ${way}`);
  }
  assert.deepEqual((await look(cleanPhoto(withDetails(6))!.bytes, "image/jpeg")).slice(0, 2), [30, 60]);
});
await check("a PNG and a WebP: the same", async () => {
  const png = await made("image/png");
  const part = (n: string, d: number[]) => [0, 0, 0, d.length, ...text(n), ...d, 0, 0, 0, 0];
  const dirtyPng = new Uint8Array([...png.subarray(0, 33), ...part("tEXt", text("GPS 52.3702")), ...part("eXIf", text("iPhone")), ...png.subarray(33), ...text("Canon")]);
  const p = cleanPhoto(dirtyPng)!;
  assert.ok(!clean(dirtyPng) && clean(p.bytes) && p.type === "image/png");
  assert.deepEqual(await look(p.bytes, "image/png"), await look(png, "image/png"));

  const webp = await made("image/webp");
  const tail = [...text("EXIF"), 10, 0, 0, 0, ...text("iPhone GPS"), ...text("XMP "), 6, 0, 0, 0, ...text("Canon ")];
  const has = Buffer.from(webp.subarray(12, 16)).toString() === "VP8X";
  const vp8x = has ? [] : [...text("VP8X"), 10, 0, 0, 0, 0x0c, 0, 0, 0, 59, 0, 0, 29, 0, 0];
  const dirtyWebp = new Uint8Array([...webp.subarray(0, 12), ...vp8x, ...webp.subarray(12), ...tail]);
  new DataView(dirtyWebp.buffer).setUint32(4, dirtyWebp.length - 8, true);
  const w = cleanPhoto(dirtyWebp)!;
  assert.ok(!clean(dirtyWebp) && clean(w.bytes) && w.type === "image/webp");
  assert.deepEqual(await look(w.bytes, "image/webp"), await look(webp, "image/webp"));
});
await check("anything we can't be sure of is refused: HEIC, GIF, cut-off and empty files", () => {
  for (const b of [[], text("....ftypheic"), text("GIF89a"), [...jpeg.subarray(0, jpeg.length - 40)], [0xff, 0xd8, 0xff, 0xd9], [0xff, 0xd8, ...seg(0xe1, [1]), 0x41, 0x42]]) assert.equal(cleanPhoto(new Uint8Array(b)), null);
});

const OWNER = "00000000-0000-4000-8000-00000000000a";
/** A stand-in for Storage and the table, which remembers every write. */
function world(files: Record<string, Uint8Array>, o: { redraw?: Uint8Array; down?: boolean } = {}) {
  const copies = new Map<string, Uint8Array>(), rows = new Map<string, any>(), writes: string[] = [];
  let reads = 0;
  const sb = {
    storage: { from: (bucket: string) => ({
      download: async (p: string, opt?: unknown) => { reads++; const f = o.down ? null : opt ? o.redraw : files[p]; return f ? { data: new Blob([new Uint8Array(f)]), error: null } : { data: null, error: { message: "no" } }; },
      upload: async (p: string, b: Uint8Array) => { writes.push(bucket); copies.set(p, b); return { error: null }; },
      remove: async (ps: string[]) => { writes.push(bucket); ps.forEach((p) => copies.delete(p)); return { error: null }; },
    }) },
    from: () => ({ upsert: async (r: any) => { rows.set(r.bird_id, r); return { error: null }; }, select: () => ({ in: async () => ({ data: [...rows.values()], error: null }) }) }),
  };
  return { sb, copies, rows, writes, reads: () => reads };
}
const bird = (photo_url: string | null, id = "b1") => ({ id, owner_id: OWNER, photo_url });
const P = `${OWNER}/one.jpg`;

await check("a photo already uploaded: cleaned once into the separate copy, and the original is never written to", async () => {
  const w = world({ [P]: withDetails(1) });
  assert.deepEqual((await safeBirdPhotos(w.sb, [bird(P)])).get("b1"), { state: "clean", path: P });
  assert.ok(clean(w.copies.get(P)!));
  const n = w.reads();
  await safeBirdPhotos(w.sb, [bird(P)]);
  assert.equal(w.reads(), n, "not cleaned again");
  assert.deepEqual(w.writes, ["flock-birds"], "the only place written to");
  await removeFlockCopies(w.sb, [P]);
  assert.equal(w.copies.size, 0);
});
await check("a new photo is cleaned in its turn; one we can't clean is never shown, and its owner is told", async () => {
  const N = `${OWNER}/two.heic`, heic = new Uint8Array(text("....ftypheic GPS"));
  const w = world({ [P]: jpeg, [N]: heic });
  await safeBirdPhotos(w.sb, [bird(P)]);
  assert.deepEqual((await safeBirdPhotos(w.sb, [bird(N)])).get("b1"), { state: "problem" }, "not the old photo's answer");
  assert.ok(!w.copies.has(N));
  const redrawn = world({ [N]: heic }, { redraw: jpeg });
  assert.deepEqual(await safeBirdPhoto(redrawn.sb, bird(N)), { state: "clean", path: N }, "Storage could redraw it");
  const old = { source_path: N, problem: true, checked_at: "2026-01-01T00:00:00Z" };
  assert.deepEqual(await safeBirdPhoto(redrawn.sb, bird(N), old), { state: "clean", path: N }, "tried again after a day");
});
await check("Storage down: not shown this time, and not called a problem", async () => {
  const w = world({ [P]: jpeg }, { down: true });
  assert.equal(await safeBirdPhoto(w.sb, bird(P)), null);
  assert.equal(w.rows.size, 0);
});
await check("the oldest photos, saved inside the row; a link to another site; another person's folder", async () => {
  const w = world({});
  const r = await safeBirdPhoto(w.sb, bird(`data:image/jpeg;base64,${Buffer.from(withDetails(1)).toString("base64")}`));
  assert.ok(r && "inline" in r && clean(new Uint8Array(Buffer.from(r.inline.split(",")[1], "base64"))));
  assert.deepEqual(await safeBirdPhoto(w.sb, bird("https://example.com/a.jpg")), { state: "problem" });
  assert.equal(await safeBirdPhoto(w.sb, bird("someone-else/a.jpg")), null);
});
await check("no Flock code signs a bird's original photo, and the copy goes whenever the original does", () => {
  const src = (f: string) => readFileSync(f, "utf8");
  const code = src("src/lib/flockMedia.functions.ts").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(code, /signOwnerPhoto|bird-photos/);
  for (const f of ["src/lib/birdMedia.functions.ts", "src/lib/handoff.functions.ts", "src/routes/api/public/hooks/photo-erase.ts"]) assert.match(src(f), /removeFlockCopies\(sb, /, f);
  assert.match(src("src/lib/accountMedia.ts"), /bucket: "flock-birds", prefix: userId/);
  const others = execFileSync("grep", ["-rlE", "signOwnerPhoto\\(", "src"], { encoding: "utf8" }).trim().split("\n").sort();
  assert.deepEqual(others, ["src/lib/handoff.functions.ts", "src/lib/household.functions.ts", "src/lib/mediaSigning.server.ts", "src/lib/sitter.functions.ts"], "care only: sitters, household and a new owner");
});
await browser.close();
console.log(`\n${passed} passed`);
