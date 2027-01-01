// "We've updated our terms of service and privacy policy." on Home, for
// everyone who had an account before the new text went live. Closing it puts it
// away for good, on every device (closedCards.ts). Brittany's words, Jan 1, 2027.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trans, useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { K } from "@/components/kya";
import { getLocalUser } from "@/integrations/supabase/currentUser";
import { useCloseCard, useClosedCards } from "@/lib/closedCards";
import { hadAccountBefore } from "@/lib/legalText";

const linkClass = "font-[700] underline underline-offset-2";

export function LegalNotice() {
  const { t } = useTranslation();
  const { data: existing } = useQuery({
    queryKey: ["legal-notice", "existing-account"],
    staleTime: Infinity,
    queryFn: async () => hadAccountBefore((await getLocalUser()).data.user?.created_at),
  });
  const closed = useClosedCards(existing === true);
  const close = useCloseCard();
  if (!existing || !closed || closed.has("legal_2027")) return null;
  return (
    <section data-testid="legal-notice" aria-label={t("legal.noticeLabel", "Updated terms and privacy policy")}
      className="flex items-start gap-1 rounded-[18px] border bg-white py-1.5 pl-4 pr-1.5" style={{ borderColor: K.line }}>
      <p className="m-0 min-w-0 flex-1 py-2.5 text-[15px] leading-[1.6]" style={{ color: K.ink }}>
        <Trans i18nKey="legal.notice" defaults="We've updated our <terms>terms of service</terms> and <privacy>privacy policy</privacy>."
          components={{
            terms: <Link to="/terms" className={linkClass} style={{ color: K.moss }} />,
            privacy: <Link to="/privacy" className={linkClass} style={{ color: K.moss }} />,
          }} />
      </p>
      <button type="button" onClick={() => close.mutate("legal_2027")} aria-label={t("common.close", "Close")}
        className="grid size-11 shrink-0 place-items-center" style={{ color: K.forest }}>
        <X className="size-5" aria-hidden="true" />
      </button>
    </section>
  );
}
