import { useMemo, type KeyboardEvent, type MouseEvent } from "react";
import { useRouter } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";
import { browserAddress, leavesPhoneApp, memberTextParts } from "@/lib/memberLinks";
import { isNativeApp, nativePlatform } from "@/lib/nativeApp";

// Underlined and bold. The padding makes the tap area taller than the line
// without moving the text. No iOS link preview: press and hold is the post's or
// comment's own menu.
const LINK = "py-1.5 font-[700] underline underline-offset-2 [overflow-wrap:anywhere] [-webkit-touch-callout:none]";

/** What a member typed, with links to our own sites tappable (lib/memberLinks.ts).
 *  A tap on a link never reaches the card around it, so the Feed's preview
 *  opens the link and not the post. */
export function MemberText({ text }: { text: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const native = isNativeApp();
  // In the phone apps, pages that can take a payment open in the phone's browser.
  const parts = useMemo(() => memberTextParts(text).map((p) => (
    native && p.kind === "app" && leavesPhoneApp(p.href)
      ? { ...p, kind: "site" as const, href: browserAddress(p.href, nativePlatform(), window.location.host) } : p
  )), [text, native]);
  // Tabbing to a link below a preview's last line scrolls the preview to it. Tab
  // puts it back before focus moves on. Never on blur: a tap moves focus too, and
  // text that shifts mid-tap would open the post instead of the link.
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => { const p = e.currentTarget.parentElement; if (e.key === "Tab" && p) p.scrollTop = 0; };
  return (
    <>
      {parts.map((p, i) => {
        if (p.kind === "text") return <span key={i}>{p.text}</span>;
        if (p.kind === "site") {
          return (
            <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" draggable={false} className={LINK} style={{ color: K.moss }}
              onClick={(e) => e.stopPropagation()} onKeyDown={onKeyDown} data-testid="member-link">
              {p.text}<span className="sr-only"> {native ? t("flock.posts.linkBrowser", "(opens in your browser)") : t("flock.posts.linkNewTab", "(opens in a new tab)")}</span>
            </a>
          );
        }
        const open = (e: MouseEvent) => {
          e.stopPropagation();
          // Ctrl, Cmd or Shift and a click keep doing what the browser does.
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          router.history.push(p.href);
        };
        return <a key={i} href={p.href} draggable={false} className={LINK} style={{ color: K.moss }} onClick={open} onKeyDown={onKeyDown} data-testid="member-link">{p.text}</a>;
      })}
    </>
  );
}
