// Someone picked a membership on Membership and billing, and we couldn't check
// whether they've chosen a chapter. Nothing starts until we can (checkChapter in
// src/lib/flockJoin.ts). Looks like the confirmation it stands in for (JoinConfirm).
import { useTranslation } from "react-i18next";
import { KyaSheet } from "@/components/kya";
import { goldButton, goldStyle, INK } from "@/components/checkout/CheckoutParts";

export function ChapterUnread({ busy, onRetry, onClose }: { busy: boolean; onRetry: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <KyaSheet onClose={onClose} closeLabel={t("flock.region.close", "Close")}
      title={<h2 className="m-0 text-[22px] font-[700] leading-[1.2]" style={{ color: INK, fontFamily: "inherit" }}>{t("flock.confirm.chapterTitle", "We couldn't check your chapter")}</h2>}>
      <div data-testid="chapter-unread" aria-busy={busy} className="flex flex-col gap-4" style={{ color: INK }}>
        <p role="alert" className="m-0 text-[16px] leading-[1.5]">
          {t("flock.confirm.unread", "We couldn't load this just now. Nothing has started. Check your connection and try again.")}
        </p>
        <button type="button" data-testid="chapter-retry" disabled={busy} onClick={onRetry} className={goldButton} style={goldStyle}>{t("root.tryAgain", "Try again")}</button>
      </div>
    </KyaSheet>
  );
}
