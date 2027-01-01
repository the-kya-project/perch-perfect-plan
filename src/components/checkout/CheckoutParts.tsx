// The frame and small screens of our checkout page (backlog 1.25): white,
// near-black text, thin gray lines, DM Sans. The gold button is the only brand
// color, as Brittany asked. Checkout itself is CheckoutForm.tsx.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";
import type { CheckoutPerson } from "@/lib/checkout.functions";
import type { CheckoutVia } from "@/lib/checkout";
import { ACCOUNT_PATH } from "@/lib/yourAccount";
import { appSchemeUrl, isIPhoneBrowser } from "@/lib/openInApp";

export const INK = "#1a1a1a";
export const SOFT = "#55555a";
export const LINE = "#d9d9dc";
export const goldButton = "flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[17px] font-[700] no-underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#1a1a1a] disabled:opacity-60";
export const quietLink = "inline-flex min-h-[44px] items-center justify-center self-center text-[16px] font-[600] underline underline-offset-4";
export const goldStyle = { background: K.sunflower, color: INK, border: 0 };
/** The same button when it isn't the main thing on the page. */
export const outlineStyle = { background: "#fff", color: INK, border: `1.5px solid ${INK}` };

/** Your account, for whoever this page is for. */
export const accountHref = (via: CheckoutVia) => (via === "app" ? `${ACCOUNT_PATH}?via=app` : ACCOUNT_PATH);

/** `via` makes the photo open Your account; left out on that page itself. */
export function CheckoutFrame({ me, via, wide = false, children }: { me?: CheckoutPerson; via?: CheckoutVia; wide?: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const [broken, setBroken] = useState(false);
  const face = "grid size-10 place-items-center overflow-hidden rounded-full text-[16px] font-[700] text-white no-underline";
  const inside = me && (me.photo && !broken ? <img src={me.photo} alt="" onError={() => setBroken(true)} className="size-full object-cover" /> : me.initial);
  return (
    <div className="setup-frame checkout-frame min-h-dvh bg-white" style={{ color: INK, paddingBottom: "env(safe-area-inset-bottom)" }}>
      <header className="border-b" style={{ borderColor: LINE, paddingTop: "env(safe-area-inset-top)" }}>
        <div className={`mx-auto flex h-[68px] items-center justify-between px-5 ${wide ? "max-w-[1040px]" : "max-w-[560px]"} lg:px-8`}>
          <img src="/brand/lockups/horizontal-near-black.svg" alt="Kya & Co." width={770} height={300} className="-ml-2 h-[52px] w-auto" />
          {me && via && (
            <a href={accountHref(via)} data-testid="checkout-avatar" aria-label={t("flock.checkout.openAccount", "Your account")} title={me.name || undefined} className="-m-1 rounded-full p-1 no-underline">
              <span className={face} style={{ background: INK }}>{inside}</span>
            </a>
          )}
          {me && !via && (
            <span data-testid="checkout-avatar" role="img" aria-label={me.name ? t("flock.checkout.signedInAs", "Signed in as {{name}}", { name: me.name }) : t("flock.checkout.signedIn", "Signed in")} title={me.name || undefined}
              className={face} style={{ background: INK }}>
              {inside}
            </span>
          )}
        </div>
      </header>
      <main className={`mx-auto px-5 pb-12 pt-7 ${wide ? "max-w-[1040px]" : "max-w-[560px]"} lg:px-8 lg:pt-10`}>{children}</main>
    </div>
  );
}

/** A title, a line or two, and one thing to do. */
export function CheckoutMessage({ me, via, title, children, action, testid }: { me?: CheckoutPerson; via?: CheckoutVia; title: string; children?: ReactNode; action: ReactNode; testid: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Moves screen readers and the keyboard to what has just changed.
  useEffect(() => heading.current?.focus(), []);
  return (
    <CheckoutFrame me={me} via={via}>
      <div data-testid={testid} className="flex flex-col gap-4 pt-4">
        <h1 ref={heading} tabIndex={-1} className="m-0 text-[28px] font-[700] leading-[1.2] tracking-[-0.01em] outline-none" style={{ fontFamily: "inherit" }}>{title}</h1>
        <div className="flex flex-col gap-2 text-[16px] leading-[1.5]">{children}</div>
        <div className="mt-2 flex flex-col gap-3">{action}</div>
      </div>
    </CheckoutFrame>
  );
}

/** How long to wait for the app to come to the front. */
const APP_WAIT_MS = 1800;

/**
 * "Back to the app". Opens the iPhone app through its own link (kyaco://),
 * which every App Store version since 1.0.3 answers, in Safari and Chrome. A
 * page can't ask whether the app is there, so if we're still in front a moment
 * later, it says what to do instead.
 */
export function BackToApp({ done = false, second = false }: { done?: boolean; second?: boolean }) {
  const { t } = useTranslation();
  const [stuck, setStuck] = useState(false);
  const timer = useRef(0);
  useEffect(() => {
    const left = () => { if (document.visibilityState === "hidden") window.clearTimeout(timer.current); };
    document.addEventListener("visibilitychange", left);
    window.addEventListener("pagehide", left);
    return () => {
      window.clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", left);
      window.removeEventListener("pagehide", left);
    };
  }, []);
  const go = () => {
    if (!isIPhoneBrowser()) { setStuck(true); return; }
    setStuck(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStuck(true), APP_WAIT_MS);
    window.location.href = appSchemeUrl("/flock");
  };
  return (
    <>
      <button type="button" data-testid="back-to-app" onClick={go} className={goldButton} style={second ? outlineStyle : goldStyle}>{t("flock.checkout.backToApp", "Back to the app")}</button>
      <p role="status" data-testid="back-to-app-stuck" className="m-0 text-center text-[15px] leading-[1.5]" style={{ color: INK }}>
        {stuck && (done
          ? t("flock.checkout.openAppDone", "You're all set. Open the Kya & Co. app to get started.")
          : t("flock.checkout.openApp", "Open the Kya & Co. app to carry on."))}
      </p>
    </>
  );
}

/** "Manage your account", as a quiet second choice under the button. */
export function ManageLink({ via }: { via: CheckoutVia }) {
  const { t } = useTranslation();
  return <a href={accountHref(via)} data-testid="manage-account" className={quietLink} style={{ color: INK }}>{t("flock.checkout.manage", "Manage your account")}</a>;
}

/** Where a message page leads: back to the app, or on to the Flock here. */
export function OnwardButton({ via, href = "/flock", done, second, closed }: { via: CheckoutVia; href?: string; done?: boolean; second?: boolean; /** The Flock is closed to them. */ closed?: boolean }) {
  const { t } = useTranslation();
  if (via === "app") return <BackToApp done={done} second={second} />;
  if (closed) return <a href="/dashboard" data-testid="go-home" className={goldButton} style={goldStyle}>{t("flock.review.home", "Go to Home")}</a>;
  // A full page load, so the Community reads the new membership afresh.
  return (
    <a href={href} data-testid="go-to-flock" className={goldButton} style={second ? outlineStyle : goldStyle}>
      {href === "/flock" ? t("flock.checkout.goToFlock", "Go to the Flock") : t("flock.checkout.openMembership", "Open Membership and billing")}
    </a>
  );
}
