import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { K, KyaCard, KyaHeading } from "@/components/kya";
import { usePause } from "@/components/flock/StandingParts";
import { useJourneysToShareAgain } from "@/lib/flockStanding";
import { setJourneyVisibility } from "@/lib/journeyData";

/** Let back in (backlog 2.14): the journeys they used to share are "Just me",
 *  and each one is theirs to share again or leave. Sharing brings back the
 *  comments and reactions on it, until they're deleted for good. Nothing for
 *  anyone else. */
export function ShareAgainCard() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { paused } = usePause();
  const { data } = useJourneysToShareAgain();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);
  if (!data?.length || paused) return null;
  const share = async (id: string) => {
    setBusy(id); setError(false);
    try { await setJourneyVisibility(id, "community"); await qc.invalidateQueries({ queryKey: ["flock"] }); }
    catch { setError(true); }
    finally { setBusy(null); }
  };
  return (
    <div data-testid="share-again"><KyaCard className="flex flex-col gap-2 p-5">
      <KyaHeading size={20}>{t("flock.standing.shareAgain.title", "Share your journeys again?")}</KyaHeading>
      <p className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>{t("flock.standing.shareAgain.line", "They're \"Just me\" now. Share the ones you'd like the community to see, and their comments and reactions come back with them.")}</p>
      {error && <p role="alert" className="m-0 text-[14px]" style={{ color: K.red }}>{t("flock.journeys.page.error", "We couldn't save that. Check your connection and try again.")}</p>}
      <ul className="m-0 flex list-none flex-col p-0">
        {data.map((j) => (
          <li key={j.journey_id} className="flex items-center justify-between gap-3 border-t py-2 first:border-t-0" style={{ borderColor: K.line, color: K.forest }}>
            <span className="min-w-0 text-[15px] font-[700]">{j.bird_name} · {j.skill}</span>
            <button type="button" disabled={!!busy} onClick={() => void share(j.journey_id)} data-share-again={j.journey_id}
              aria-label={t("flock.standing.shareAgain.shareAria", "Share {{name}} with the community", { name: `${j.bird_name} · ${j.skill}` })}
              className="min-h-[44px] shrink-0 rounded-full px-4 text-[14px] font-[700] disabled:opacity-50" style={{ background: K.lime, color: K.forest }}>
              {t("flock.standing.shareAgain.share", "Share")}
            </button>
          </li>
        ))}
      </ul>
    </KyaCard></div>
  );
}
