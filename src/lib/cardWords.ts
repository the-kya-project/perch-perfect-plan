// The share card's own words (share card customization, PR 4): the member can
// change the card's title line, up to 60 characters, and Reset it. Nothing is
// saved: the words live on the screen until the member leaves it, and only the
// card file they save or share carries them. Pinned by
// scripts/card-words.test.ts.

/** The longest title, in characters (emoji count as one). */
export const TITLE_MAX = 60;

/** Characters, counting an emoji or accented letter as one. */
export function titleLength(s: string): number {
  return [...s].length;
}

/** The title as typed, kept to 60 characters (never cutting an emoji in half),
 *  without line breaks or control characters. Spaces stay as typed, so the
 *  field doesn't fight the cursor. */
export function limitTitle(s: string): string {
  // eslint-disable-next-line no-control-regex
  const flat = s.replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "");
  return [...flat].slice(0, TITLE_MAX).join("");
}

/** What the card shows: the member's title, tidied (spaces collapsed, trimmed),
 *  or the card's own title when they haven't written one or cleared it. */
export function cardTitle(custom: string | null, fallback: string): string {
  if (custom === null) return fallback;
  const tidy = limitTitle(custom).replace(/\s+/g, " ").trim();
  return tidy || fallback;
}
