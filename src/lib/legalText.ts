// The terms and the privacy policy (src/legal/terms.md, src/legal/privacy.md)
// are Brittany's approved text, kept word for word in files of their own. This
// turns them into plain data that components/LegalText.tsx draws in the legal
// page design. Only what the two files use: "### heading", paragraphs, "- "
// lists, tables, **bold**, [words](https://…) and email addresses.
// Pinned by scripts/legal-pages.test.ts.

/** The day the current text went live, in Eastern time. Set it in the same
 *  change that puts new text on /terms and /privacy. */
export const LEGAL_LIVE_DAY = "2027-01-01";

/** "January 2, 2027" */
export const legalDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Who the one-time notice is for: everyone with an account by the end of the
 *  day the text went live. Later accounts agreed to this text. */
export function hadAccountBefore(createdAt: string | null | undefined, day = LEGAL_LIVE_DAY): boolean {
  if (!createdAt) return false;
  // Midnight at the end of that day is 05:00 UTC in Eastern standard time.
  return Date.parse(createdAt) < Date.parse(`${day}T05:00:00Z`) + 86_400_000;
}

export type LegalInline = { text: string; bold?: true; href?: string };
export type LegalBlock =
  | { kind: "heading"; id: string; text: string }
  | { kind: "paragraph"; content: LegalInline[] }
  | { kind: "list"; items: LegalInline[][] }
  | { kind: "table"; columns: string[]; rows: string[][] };

const INLINE = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

export function legalInline(text: string): LegalInline[] {
  const out: LegalInline[] = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push(m[1] ? { text: m[1], bold: true } : m[2] ? { text: m[2], href: m[3] } : { text: m[4], href: `mailto:${m[4]}` });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export function parseLegal(source: string): LegalBlock[] {
  return source.trim().split(/\n{2,}/).map((block): LegalBlock => {
    const lines = block.split("\n");
    if (lines[0].startsWith("### ")) {
      const text = lines[0].slice(4);
      return { kind: "heading", id: text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), text };
    }
    if (lines.every((l) => l.startsWith("- "))) return { kind: "list", items: lines.map((l) => legalInline(l.slice(2))) };
    if (lines[0].startsWith("|")) return { kind: "table", columns: cells(lines[0]), rows: lines.slice(2).map(cells) };
    return { kind: "paragraph", content: legalInline(lines.join(" ")) };
  });
}
