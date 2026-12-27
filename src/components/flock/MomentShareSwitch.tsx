// "Also share with the community" on the care app's Add a milestone sheet
// (backlog CR10, mockup Final-09-Moment; rules in src/lib/flockMomentShare.ts).
//
// Lazy-loaded: the moments page imports only the gate helper (src/lib/flock.ts)
// and loads this file once the cached flock_enabled() is true, so free
// accounts never fetch it and the sheet makes no new call for them.
import { useEffect } from "react";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { K } from "@/components/kya";
import { VetNudgeCard } from "@/components/flock/PostParts";
import { useOwnBirds, useShownChoices } from "@/lib/flockData";
import { postKeys } from "@/lib/flockPostData";
import { FLOCK_ACCESS_QUERY } from "@/lib/flockJoin";
import { barredNow, FLOCK_STANDING_QUERY, pausedNow } from "@/lib/flockStanding";
import { MOMENT_SHARE_SPACE, momentShareBody, offersMomentShare } from "@/lib/flockMomentShare";
import { shareMomentToFlock } from "@/lib/flockMomentShare.functions";
import { vetNudgeTier, type VetSign, type VetTier } from "@/lib/flockPosts";
import { possessive } from "@/lib/journeys";
import { trackFlock } from "@/lib/flockAnalytics";
import { noteServerFnError } from "@/lib/saveErrors";
import { supabase } from "@/integrations/supabase/client";

/** The switch, off by default; nothing at all unless it's offered. With
 *  `nudge`, the vet card under it ("Post anyway, after I've called"). */
export default function MomentShareSwitch({ birdId, birdName, hasPhoto, on, onChange, nudge, busy, onPostAnyway }: {
  birdId: string;
  birdName: string;
  hasPhoto: boolean;
  on: boolean;
  onChange: (on: boolean) => void;
  nudge: VetTier | null;
  busy: boolean;
  onPostAnyway: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { data: access } = useQuery(FLOCK_ACCESS_QUERY);
  const { data: standing } = useQuery(FLOCK_STANDING_QUERY);
  const { data: ownBirds } = useOwnBirds();
  const { data: shown } = useShownChoices();
  // Paused or removed (backlog 2.14): sharing is a way of posting, so it isn't offered.
  const offered = !pausedNow(standing) && !barredNow(standing) && offersMomentShare({
    gateOn: true, access, editing: false, birdId, ownBirdIds: (ownBirds ?? []).map((b) => b.id), shown,
  });
  useEffect(() => { if (!offered && on) onChange(false); }, [offered, on, onChange]);
  if (!offered) return null;

  const label = t("flock.momentShare.label", "Also share with the community");
  const bird = birdName.trim() ? birdName : t("birdMoments.thisBird", "This bird");
  return (
    <>
      <div className="flex items-center gap-3 rounded-[14px] px-3.5 py-3" style={{ background: K.mist, border: "1px solid var(--sage-100)" }} data-testid="moment-share">
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[15px] font-[700]" style={{ color: K.forest }}>{label}</p>
          <p className="m-0 mt-0.5 text-[13px] leading-[1.35]" style={{ color: K.quiet }}>
            {hasPhoto
              ? t("flock.momentShare.lineWithPhoto", "Posts to the community Feed with {{bird}} photo", { bird: possessive(bird, i18n.language) })
              : t("flock.momentShare.line", "Posts to the community Feed")}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={label}
          disabled={busy}
          onClick={() => onChange(!on)}
          className="relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors disabled:opacity-60"
          style={{ background: on ? K.forest : "#c4d2c4" }}
          data-testid="moment-share-switch"
        >
          <span className="absolute top-[3px] size-6 rounded-full transition-[left]" style={{ left: on ? 23 : 3, background: on ? K.lime : "#fff" }} />
        </button>
      </div>
      {on && nudge && <VetNudgeCard tier={nudge} busy={busy} onPostAnyway={onPostAnyway} />}
    </>
  );
}

/** Which vet card the moment's words bring up, if any (the same phrases and
 *  tiers as every post). A failure to read the phrases shows none: the nudge
 *  never blocks. */
export async function momentShareNudge(qc: QueryClient, title: string, birdName: string, lang: string): Promise<VetTier | null> {
  try {
    const signs = await qc.fetchQuery({
      queryKey: postKeys.vetSigns,
      staleTime: 30 * 60_000,
      queryFn: async (): Promise<VetSign[]> => {
        const { data, error } = await (supabase as any).rpc("flock_vet_sign_tiers");
        if (error) throw error;
        return (data ?? []) as VetSign[];
      },
    });
    return vetNudgeTier(`${title}\n${momentShareBody(birdName, title, lang)}`, signs);
  } catch {
    return null;
  }
}

/** Post the saved moment to Flock talk. Never throws: the moment is saved
 *  whatever happens here. */
export async function shareSavedMoment(input: {
  qc: QueryClient; momentId: string; title: string; birdName: string; lang: string; hasPhoto: boolean; vetNudged: boolean;
  t: (key: string, fallback: string) => string;
}): Promise<void> {
  try {
    const r = await shareMomentToFlock({ data: {
      momentId: input.momentId, body: momentShareBody(input.birdName, input.title, input.lang), vetNudged: input.vetNudged,
    } });
    void trackFlock("flock_post_created", {
      space: MOMENT_SHARE_SPACE, status: r.status, has_photo: input.hasPhoto, photo_count: input.hasPhoto ? 1 : 0, has_bird: true,
    });
    void input.qc.invalidateQueries({ queryKey: postKeys.all });
    toast.success(input.t("flock.momentShare.shared", "Shared with the community."));
  } catch (e) {
    noteServerFnError(e, "flock_moment_share");
    toast.error(input.t("flock.momentShare.error", "Your moment is saved. We couldn't share it with the community."));
  }
}
