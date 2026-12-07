import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { hasStoredSession } from "@/lib/authReady";
import { sessionEndRedirect, signOutWasOnPurpose, type SessionEndInput } from "@/lib/sessionEnd";

/**
 * Watch for the session ending while a signed-in screen is open, and send the
 * reader to sign-in with their place kept (rules: sessionEnd.ts).
 *
 * Two ways in: the auth client's SIGNED_OUT (a refresh the server turned down,
 * or another tab signing out), and a fresh read of the session whenever the
 * screen comes back to the foreground, which also catches a login that was
 * removed from the device without an event.
 */
export function useSessionEndWatch(): void {
  const navigate = useNavigate();
  useEffect(() => {
    let cancelled = false;
    let leaving = false;
    const here = () => window.location.pathname + window.location.search + window.location.hash;
    const decide = (trigger: SessionEndInput["trigger"], live: boolean) => {
      if (cancelled || leaving) return;
      const href = sessionEndRedirect({ trigger, live, stored: hasStoredSession(), onPurpose: signOutWasOnPurpose(), here: here() });
      if (!href) return;
      leaving = true;
      void navigate({ href, replace: true });
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") decide("signed_out", !!session);
    });
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void supabase.auth.getSession().then(
        ({ data }) => decide("check", !!data.session),
        () => { /* the auth client failed; the route guard handles the next navigation */ },
      );
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [navigate]);
}
