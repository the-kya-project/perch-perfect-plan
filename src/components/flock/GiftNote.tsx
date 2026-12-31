// What a gift means for a membership someone already has, on Membership (website
// and apps) and Your account. None of the gift is lost: it starts when the time
// they have ends, and a website member isn't charged during it (freeTime.ts).
// Draft wording (docs/REVIEW_QUEUE.md).
import { Gift } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";
import { longBillingDay } from "@/lib/billing";
import type { GiftCover } from "@/lib/freeTime";
import { giftWaiting } from "@/lib/giftCopy";
import { pickLocale } from "@/lib/i18n/config";

export function GiftNote({ cover, source, ending, stuck }: {
  cover: GiftCover;
  source: "website" | "apple" | "google";
  /** Canceled, and running to its end. */
  ending: boolean;
  /** The last payment didn't go through. */
  stuck?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const day = (iso: string | null) => (iso ? longBillingDay(iso, pickLocale(i18n.language)) : "");
  const start = day(cover.start);
  const end = day(cover.end);
  const line = cover.state === "waiting"
    ? stuck
      ? t("flock.gift.stuck", "Your gift is saved, and none of it has been used. Once your payment goes through, it starts after the time you've paid for.")
      : giftWaiting(t, source === "website" ? null : source)
    : cover.state === "running"
      ? source === "website" && !ending
        ? t("flock.gift.running", "Your gift covers your membership until {{end}}. You won't be charged before then.", { end })
        : t("flock.gift.runningPlain", "Your gift membership runs until {{end}}.", { end })
      : source === "website" && !ending
        ? t("flock.gift.next", "Your gift starts on {{start}}, when the time you already have ends, and runs until {{end}}. You won't be charged during it.", { start, end })
        : t("flock.gift.nextEnding", "Your gift starts on {{start}} and runs until {{end}}.", { start, end });
  return (
    <section data-testid="gift-note" data-state={cover.state} className="flex items-start gap-3 rounded-[18px] p-4" style={{ background: K.lime, color: K.forest }}>
      <Gift className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p className="m-0 text-[15px] leading-[1.5]">{line}</p>
    </section>
  );
}
