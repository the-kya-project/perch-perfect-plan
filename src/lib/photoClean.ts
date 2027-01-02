// Takes everything but the picture out of a photo file: location, camera, time,
// captions, hidden thumbnails and anything tacked on after the picture. Works on
// the file's own bytes, so the picture itself isn't redrawn or recompressed, and
// runs on the server. Only known picture parts are kept, so a kind of detail we
// haven't heard of goes too. The one thing carried over is which way up a JPEG
// goes. null = we can't be sure, so the caller must not show the photo.
export type CleanPhoto = { bytes: Uint8Array; type: "image/jpeg" | "image/png" | "image/webp" };

export function cleanPhoto(bytes: Uint8Array): CleanPhoto | null {
  const as = (type: CleanPhoto["type"], out: Uint8Array | null) => (out ? { bytes: out, type } : null);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return as("image/jpeg", cleanJpeg(bytes));
  if (PNG.every((b, i) => bytes[i] === b)) return as("image/png", cleanPng(bytes));
  if (ascii(bytes, 0) === "RIFF" && ascii(bytes, 8) === "WEBP") return as("image/webp", cleanWebp(bytes));
  return null; // HEIC, GIF and the rest
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ascii = (b: Uint8Array, at: number) => String.fromCharCode(...b.subarray(at, at + 4));

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Frame headers and tables: what a decoder needs, and nothing else. */
const isPicturePart = (m: number) => (m >= 0xc0 && m <= 0xcf) || m === 0xdb || m === 0xdd || m === 0xdc;

function cleanJpeg(b: Uint8Array): Uint8Array | null {
  const keep: Uint8Array[] = [];
  let way = 1, scans = 0, i = 2;
  while (i + 1 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xd9) { // the end: a second picture or a maker's notes after it are left out
      return scans ? concat([b.subarray(0, 2), ...(way > 1 ? [orientationOnly(way)] : []), ...keep, b.subarray(i, i + 2)]) : null;
    }
    if (i + 3 >= b.length) return null;
    const end = i + 2 + ((b[i + 2] << 8) | b[i + 3]);
    if (end < i + 4 || end > b.length) return null;
    if (m === 0xda) {
      // Picture data runs to the next marker that isn't an escaped byte or a restart.
      let j = end;
      while (j + 1 < b.length && !(b[j] === 0xff && b[j + 1] !== 0 && b[j + 1] !== 0xff && !(b[j + 1] >= 0xd0 && b[j + 1] <= 0xd7))) j++;
      if (j + 1 >= b.length) return null;
      keep.push(b.subarray(i, j));
      scans++;
      i = j;
      continue;
    }
    if (m === 0xe1) way = orientation(b.subarray(i + 4, end)) ?? way;
    else if (m === 0xee && ascii(b, i + 4) === "Adob") keep.push(b.subarray(i, end)); // how its colors are stored
    else if (isPicturePart(m)) keep.push(b.subarray(i, end));
    i = end;
  }
  return null;
}

/** Which way up, 1–8, from an EXIF block. */
function orientation(x: Uint8Array): number | null {
  if (ascii(x, 0) !== "Exif" || x.length < 14) return null;
  const v = new DataView(x.buffer, x.byteOffset + 6, x.length - 6);
  const le = v.getUint16(0) === 0x4949;
  try {
    const dir = v.getUint32(4, le);
    for (let n = v.getUint16(dir, le), k = 0; k < n; k++) {
      const at = dir + 2 + k * 12;
      if (v.getUint16(at, le) === 0x0112) { const o = v.getUint16(at + 8, le); return o >= 1 && o <= 8 ? o : null; }
    }
  } catch { /* a broken block: as if it had none */ }
  return null;
}

/** An EXIF block that says which way up, and nothing more. */
const orientationOnly = (way: number) => new Uint8Array([
  0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, way, 0, 0, 0, 0, 0, 0,
]);

const PNG_PARTS = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "sBIT", "bKGD"]);

function cleanPng(b: Uint8Array): Uint8Array | null {
  const keep = [b.subarray(0, 8)];
  const v = new DataView(b.buffer, b.byteOffset, b.length);
  for (let i = 8; i + 12 <= b.length;) {
    const end = i + 12 + v.getUint32(i);
    if (end > b.length) return null;
    const part = ascii(b, i + 4);
    if (PNG_PARTS.has(part)) keep.push(b.subarray(i, end));
    if (part === "IEND") return concat(keep);
    i = end;
  }
  return null;
}

function cleanWebp(b: Uint8Array): Uint8Array | null {
  const v = new DataView(b.buffer, b.byteOffset, b.length);
  const keep: Uint8Array[] = [];
  let picture = false;
  const stop = Math.min(b.length, 8 + v.getUint32(4, true));
  for (let i = 12; i + 8 <= stop;) {
    const size = v.getUint32(i + 4, true);
    const end = i + 8 + size + (size % 2);
    if (i + 8 + size > stop) return null;
    const part = ascii(b, i);
    if (part === "ANIM" || part === "ANMF") return null;
    if (part === "VP8X") {
      const head = b.slice(i, end);
      head[8] &= 0x10; // only "has see-through parts" stays true
      keep.push(head);
    } else if (part === "VP8 " || part === "VP8L" || part === "ALPH") {
      keep.push(b.subarray(i, end));
      picture ||= part !== "ALPH";
    }
    i = end;
  }
  if (!picture) return null;
  const body = concat(keep);
  const head = new Uint8Array(12);
  head.set(b.subarray(0, 12));
  new DataView(head.buffer).setUint32(4, body.length + 4, true);
  return concat([head, body]);
}
