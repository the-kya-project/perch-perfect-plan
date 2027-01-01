// For members with no bird in the app: the card on the welcome screen, and the
// one on the Feed they can close for good. Nothing in the Flock needs a bird.
// Wording by Brittany, Jan 1, 2027.
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";
import { K, KyaHeading, KyaSecondaryButton } from "@/components/kya";
import { supabase } from "@/integrations/supabase/client";
import { useCloseCard, useClosedCards } from "@/lib/closedCards";
import { rememberMode } from "@/lib/flock";

/** True only when no bird is, or ever was, in their care side: their own, one
 *  they help with, or one that has passed. Undefined until we know. */
export function useNoBird(): boolean | undefined {
  const { data } = useQuery({
    queryKey: ["flock", "no-bird"],
    queryFn: async () => {
      const { data, error } = await supabase.from("birds").select("id").limit(1);
      if (error) throw error;
      return (data ?? []).length === 0;
    },
  });
  return data;
}

/** Over to the care side to add one. */
export function useAddBird(): () => void {
  const navigate = useNavigate();
  return () => { rememberMode("care"); void navigate({ to: "/birds/new" }); };
}

export function BirdAtHomeCard({ onAdd, disabled }: { onAdd: () => void; disabled?: boolean }) {
  const { t } = useTranslation();
  const lines = [
    t("flock.welcome.birdRoutine", "Keep their routine, diet, and weight in one place."),
    t("flock.welcome.birdHealth", "Notice small changes in their health early."),
    t("flock.welcome.birdShare", "Share their care with a sitter or your family."),
  ];
  return (
    <section data-testid="welcome-no-bird" className="flex flex-col gap-3 rounded-[22px] p-5" style={{ background: K.lime }}>
      <KyaHeading size={22}>{t("flock.welcome.birdTitle", "Do you have a bird at home?")}</KyaHeading>
      <p className="m-0 text-[15px] leading-[1.5]" style={{ color: K.forest }}>
        {t("flock.welcome.birdLine", "Kya & Co. is also a free care app, and it's yours to use as long as you like.")}
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {lines.map((l) => (
          <li key={l} className="flex items-start gap-2.5 text-[15px] leading-[1.45]" style={{ color: K.forest }}>
            <Check className="mt-[3px] size-4 shrink-0" strokeWidth={3} aria-hidden="true" />{l}
          </li>
        ))}
      </ul>
      <KyaSecondaryButton className="mt-1 w-full" onClick={onAdd} disabled={disabled}>{t("flock.noBird.add", "Add my bird")}</KyaSecondaryButton>
    </section>
  );
}

export function FeedAddBirdCard() {
  const { t } = useTranslation();
  const noBird = useNoBird();
  const closed = useClosedCards(noBird === true);
  const close = useCloseCard();
  const add = useAddBird();
  if (!noBird || !closed || closed.has("feed_add_bird")) return null;
  return (
    <section data-testid="feed-add-bird" className="relative flex flex-col gap-3 rounded-[20px] bg-white p-5" style={{ border: `1px solid ${K.line}` }}>
      <KyaHeading size={20} className="pr-10">{t("flock.noBird.title", "Add your bird")}</KyaHeading>
      <p className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>
        {t("flock.noBird.line", "Set up their free care plan, and introduce them to the Flock if you'd like.")}
      </p>
      <KyaSecondaryButton onClick={add}>{t("flock.noBird.add", "Add my bird")}</KyaSecondaryButton>
      <button type="button" onClick={() => close.mutate("feed_add_bird")} aria-label={t("common.close", "Close")}
        className="absolute right-2 top-2 grid size-11 place-items-center" style={{ color: K.quiet }}>
        <X className="size-5" aria-hidden="true" />
      </button>
    </section>
  );
}
