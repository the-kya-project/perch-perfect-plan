/**
 * Links to our own sites inside what a member typed (Community posts and
 * comments). Only thekyaproject.com and app.thekyaproject.com, with or without
 * https:// and www.; every other address stays plain text, so nobody can use
 * posts for spam. Lookalikes (thekyaproject.com.example.com), other subdomains,
 * email addresses, ports and "name@" tricks aren't ours.
 *
 * The address a link opens is always built here, from our own host names, never
 * taken from the text. MemberText draws the result as React elements, never HTML.
 */
export type MemberTextPart =
  | { kind: "text"; text: string }
  /** The website, or an address on the app that isn't a screen: a new tab, or the phone's browser. */
  | { kind: "site"; text: string; href: string }
  /** A screen in our app: `href` is its path, opened in the app the member is in. */
  | { kind: "app"; text: string; href: string };

const SITE_HOST = "thekyaproject.com";
const APP_HOST = "app.thekyaproject.com";
const HOST = /(?:https?:\/\/)?(?:www\.)?(app\.)?thekyaproject\.com/iu;
/** All that may come right before a link, in the same run of characters. */
const OPENING = /^[([{<"'“‘«*_~]*$/u;
/** All that may come right after a bare address: punctuation, 's, an emoji. */
const CLOSING = /^(?:['’]s)?(?:[.,;:!?…)\]}>"'”’»*_~]|\p{Extended_Pictographic}|\u200d|\ufe0f)*$/iu;
/** App addresses the server answers itself, so the router can't open them. */
const SERVER_PATH = /^\/(?:api|r|get|get-app|review|\.well-known)(?:\/|$)/;

/** Where the link ends: punctuation closing the sentence isn't part of it. A
 *  closing bracket stays only when the link has its opening one. */
function trimEnd(s: string): string {
  let out = s;
  for (;;) {
    const last = out.at(-1) ?? "";
    if (/[.,;:!?…"'”’»*~>]/u.test(last)) out = out.slice(0, -1);
    else if (/[)\]}]/.test(last)) {
      const open = { ")": "(", "]": "[", "}": "{" }[last]!;
      if (out.split(last).length <= out.split(open).length) return out;
      out = out.slice(0, -1);
    } else return out;
  }
}

/** One run of characters with no spaces: its link and where it sits, or null. */
function linkIn(word: string): { start: number; part: MemberTextPart } | null {
  const m = HOST.exec(word);
  if (!m || !OPENING.test(word.slice(0, m.index))) return null;
  const host = m[1] ? APP_HOST : SITE_HOST;
  const after = word.slice(m.index + m[0].length);
  let rest = "";
  if (/^[/?#]/.test(after)) rest = trimEnd(after);
  else if (!CLOSING.test(after)) return null;
  let url: URL;
  try { url = new URL(`https://${host}${rest}`); } catch { return null; }
  // A path that starts with two slashes would mean another site once it's used
  // on its own ("//example.com"), so it's never a link.
  if (url.host !== host || url.username || url.password || url.pathname.startsWith("//")) return null;
  const text = m[0] + rest;
  return {
    start: m.index,
    part: host === APP_HOST && !SERVER_PATH.test(url.pathname)
      ? { kind: "app", text, href: `${url.pathname}${url.search}${url.hash}` }
      : { kind: "site", text, href: url.href },
  };
}

/** The text in order, split into plain text and links. Joining every part's
 *  `text` gives back exactly what was typed. */
export function memberTextParts(body: string): MemberTextPart[] {
  const parts: MemberTextPart[] = [];
  let plain = "";
  for (const word of body.split(/(\s+)/)) {
    const found = linkIn(word);
    if (!found) { plain += word; continue; }
    plain += word.slice(0, found.start);
    if (plain) parts.push({ kind: "text", text: plain });
    parts.push(found.part);
    plain = word.slice(found.start + found.part.text.length);
  }
  if (plain) parts.push({ kind: "text", text: plain });
  return parts;
}

/** Gift, founding, checkout and web account pages can take a card payment, which
 *  must never open inside the iPhone or Android app. */
const PAYMENT_PAGES = ["gift", "founding", "checkout", "your-account"];

/** Does this app path (an "app" part's `href`) leave the phone apps for the
 *  phone's browser? Read as the router reads it: any case, %-codes, extra slashes. */
export function leavesPhoneApp(href: string): boolean {
  let path = href.split(/[?#]/)[0];
  try { path = decodeURIComponent(path); } catch { /* as typed */ }
  return PAYMENT_PAGES.includes(path.toLowerCase().split("/").find(Boolean) ?? "");
}

/** The address that takes one of those pages out of the app. A new window on
 *  our own https address leaves the iPhone app, but Android keeps it inside
 *  (Capacitor's launchIntent compares scheme and host), so there it's http,
 *  which the server sends straight to https. */
export function browserAddress(href: string, platform: string, host: string): string {
  return `${platform === "android" ? "http" : "https"}://${host}${href}`;
}
