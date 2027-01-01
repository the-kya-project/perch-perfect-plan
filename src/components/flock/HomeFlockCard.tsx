// Home's card about the Flock, for someone with a bird set up who isn't a
// member (Brittany, Jan 1, 2027). Loaded only once flock_enabled() is true for
// them, so Home is untouched for everyone else. Closed once, it's gone for good.
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { K, KyaHeading, KyaSecondaryButton } from "@/components/kya";
import { getBillingState } from "@/lib/billing.functions";
import { useCloseCard, useClosedCards } from "@/lib/closedCards";
import { barredNow, FLOCK_STANDING_QUERY } from "@/lib/flockStanding";
import { useFlockDoor } from "@/lib/useFlockDoor";

export default function HomeFlockCard({ birdName }: { birdName: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const closed = useClosedCards();
  const ask = !!closed && !closed.has("home_flock");
  const door = useFlockDoor(ask);
  const { data: standing } = useQuery({ ...FLOCK_STANDING_QUERY, enabled: ask });
  // "You can try it free" isn't true for someone who's had their free trial.
  const { data: billing } = useQuery({ queryKey: ["flock", "billing"], enabled: ask && door === "open", staleTime: 5 * 60_000, queryFn: () => getBillingState() });
  const close = useCloseCard();
  if (!ask || door !== "open" || !standing || barredNow(standing)) return null;
  if (!billing?.enabled || billing.trialUsed || billing.returning || billing.storeChannel) return null;
  return (
    <section data-testid="home-flock-card" className="relative flex flex-col gap-3 rounded-[20px] p-5" style={{ background: K.lime }}>
      <KyaHeading size={21} className="pr-10">{t("dashboard.flockCard.title", "Meet other bird people")}</KyaHeading>
      <p className="m-0 text-[15px] leading-[1.5]" style={{ color: K.forest }}>
        {t("dashboard.flockCard.line", "The Flock is our community, and it's right here in the app. You can try it free, and {{name}}'s care plan stays free either way.", { name: birdName })}
      </p>
      <KyaSecondaryButton onClick={() => void navigate({ to: "/flock/join", search: { source: "care_app" } })}>{t("dashboard.flockCard.cta", "See the Flock")}</KyaSecondaryButton>
      <button type="button" onClick={() => close.mutate("home_flock")} aria-label={t("common.close", "Close")}
        className="absolute right-2 top-2 grid size-11 place-items-center" style={{ color: K.forest }}>
        <X className="size-5" aria-hidden="true" />
      </button>
    </section>
  );
}
