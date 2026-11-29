// "Continue with Google" and "Continue with Apple" (everywhere but the Android
// app; see appleSignInAvailable): the
// one set of provider buttons for /auth and the invite and handoff
// create-account forms, so all three offer the same methods under the same
// conditions and go through the same sign-in code (lib/nativeOAuth).
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K, KyaSecondaryButton } from "@/components/kya";
import {
  providerSignInRoute,
  reportProviderUnavailable,
  signInWithApple,
  signInWithGoogle,
  SignInError,
  SignInUnavailable,
  unavailableMessage,
  type SignInMode,
} from "@/lib/nativeOAuth";
import { appleSignInAvailable } from "@/lib/nativeApp";

type Provider = "google" | "apple";

export function SocialSignInButtons({ redirectPath, mode = "signup", beforeStart, disabled, onBusyChange, onError, onUseEmail }: {
  /** Same-origin path the provider returns to (web) or that's pushed once the
   *  native sign-in finishes, e.g. "/welcome" or "/invite/<token>". */
  redirectPath: string;
  /** Which form this is, for analytics (/auth passes its mode; invite and handoff forms are sign-ups). */
  mode?: SignInMode;
  /** Runs right before the provider starts (/auth stashes its return path here). */
  beforeStart?: () => void;
  disabled?: boolean;
  /** True while a provider sign-in is running, so the page can hold its other buttons. */
  onBusyChange?: (busy: boolean) => void;
  /** Called with null when a sign-in starts and with the message when one fails. */
  onError: (message: string | null) => void;
  /** Called when a provider turns out not to work in this build, so the page
   *  can move focus to its email field. */
  onUseEmail?: () => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState<Provider | null>(null);
  // Read after mount, not during render: the server can't tell it's rendering
  // for one of the apps, so deciding during render made the server HTML and the
  // app's first render disagree whenever the app opened straight onto /auth
  // (React errors #422/#520, recovered by a re-render).
  const [showApple, setShowApple] = useState(false);
  // Providers this build can't sign in with at all: no SocialLogin plugin and
  // no in-app web flow (checked once on load, or learned from a tap). Their
  // buttons are hidden and the note under the buttons points to email. Read
  // after mount, like showApple; the first render matches the server's.
  const [unavailable, setUnavailable] = useState<Provider[]>([]);
  useEffect(() => {
    const apple = appleSignInAvailable();
    setShowApple(apple);
    const offered: Provider[] = apple ? ["google", "apple"] : ["google"];
    const missing = offered.filter((p) => providerSignInRoute(p) === "unavailable");
    if (missing.length) {
      setUnavailable(missing);
      for (const p of missing) reportProviderUnavailable(p, mode);
    }
    // Once per screen load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Set synchronously on the first tap, so a second tap that lands before
  // React re-renders the disabled buttons is still ignored. Two overlapping
  // native requests cut each other off (see nativeOAuth's inFlight).
  const running = useRef(false);

  async function start(provider: Provider) {
    if (running.current) return;
    running.current = true;
    onError(null);
    setBusy(provider);
    onBusyChange?.(true);
    try {
      beforeStart?.();
      const redirectTo = window.location.origin + redirectPath;
      if (provider === "apple") await signInWithApple(redirectTo, { mode });
      else await signInWithGoogle(redirectTo, { mode });
      // A cancel resolves too, as does a sheet abandoned after 60 s: nothing
      // to show, the buttons just reset.
    } catch (err) {
      if (err instanceof SignInUnavailable) {
        // This build can't do it at all: hide the button, say so under the
        // buttons, and hand the person to the email form.
        setUnavailable((cur) => (cur.includes(provider) ? cur : [...cur, provider]));
        onUseEmail?.();
        return;
      }
      // Plain language only, never the provider's raw error text.
      onError(err instanceof SignInError
        ? err.message
        : provider === "apple"
          ? t("auth.appleSignInDidNotWork", "Apple sign-in didn't work. Please try again, or sign in with email.")
          : t("auth.googleSignInDidNotWork", "Google sign-in didn't work. Please try again, or sign in with email."));
    } finally {
      running.current = false;
      setBusy(null);
      onBusyChange?.(false);
    }
  }

  const spinner = <Loader2 className="size-4 animate-spin" aria-hidden="true" />;
  const off = disabled || busy !== null;
  return (
    <>
      {!unavailable.includes("google") && (
        <KyaSecondaryButton
          className="w-full"
          icon={busy === "google" ? spinner : <GoogleIcon />}
          onClick={() => void start("google")}
          disabled={off}
        >
          {t("auth.continueWithGoogle", "Continue with Google")}
        </KyaSecondaryButton>
      )}
      {showApple && !unavailable.includes("apple") && (
        <KyaSecondaryButton
          className="w-full"
          icon={busy === "apple" ? spinner : <AppleIcon />}
          onClick={() => void start("apple")}
          disabled={off}
        >
          {t("auth.continueWithApple", "Continue with Apple")}
        </KyaSecondaryButton>
      )}
      {unavailable.map((p) => (
        <p key={p} role="status" className="m-0 text-[13.5px] font-[500] leading-[1.45]" style={{ color: K.ink }}>
          {unavailableMessage(p)}
        </p>
      ))}
    </>
  );
}

function GoogleIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden>
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.4-1.6 4-5.5 4-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.3 12 2.3 6.7 2.3 2.4 6.6 2.4 12s4.3 9.7 9.6 9.7c5.6 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"/>
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M16.365 1.43c0 1.14-.417 2.2-1.11 2.98-.833.94-2.2 1.66-3.32 1.57-.14-1.1.42-2.27 1.06-2.99.72-.82 2-1.44 3.02-1.56.02.14.35.6.35 0zM20.5 17.02c-.55 1.27-.82 1.84-1.53 2.96-.99 1.56-2.39 3.5-4.12 3.51-1.54.02-1.93-1-4.02-.99-2.09.01-2.52 1.01-4.06.99-1.73-.02-3.05-1.77-4.04-3.33C-.05 16.5-.36 11.2 1.94 8.36 3.05 6.98 4.66 6.11 6.2 6.11c1.57 0 2.55 1 3.85 1 1.26 0 2.03-1 3.85-1 1.36 0 2.8.74 3.83 2.02-3.36 1.84-2.81 6.63.77 7.89z"/>
    </svg>
  );
}
