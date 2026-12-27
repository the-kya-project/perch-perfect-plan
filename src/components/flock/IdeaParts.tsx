import { Link } from "@tanstack/react-router";
import { Hammer, Leaf, Lightbulb, Puzzle, Target } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { K } from "@/components/kya";
import type { IdeaCategory, IdeaOutcome, TodaysIdea } from "@/lib/flockIdeas";
import type { BirdPronoun } from "@/lib/journeys";

export function categoryLabel(t: TFunction, c: IdeaCategory): string {
  switch (c) {
    case "enrichment": return t("flock.idea.cat.enrichment", "Enrichment");
    case "did_you_know": return t("flock.idea.cat.didYouKnow", "Did you know");
    case "project": return t("flock.idea.cat.project", "Project");
    case "training": return t("flock.idea.cat.training", "Training");
    case "conservation": return t("flock.idea.cat.conservation", "Conservation");
  }
}

export function outcomeLabel(t: TFunction, o: IdeaOutcome, pronoun: BirdPronoun = "they"): string {
  switch (o) {
    case "loved": return t("flock.idea.loved", "Loved it");
    case "curious": return t("flock.idea.curious", "Curious");
    case "not_for": return pronoun === "he" ? t("flock.idea.notForHim", "Not for him")
      : pronoun === "she" ? t("flock.idea.notForHer", "Not for her")
      : t("flock.idea.notForThem", "Not for them");
  }
}

function CategoryIcon({ category }: { category: IdeaCategory }) {
  const Icon = category === "training" ? Target : category === "project" ? Hammer : category === "conservation" ? Leaf
    : category === "did_you_know" ? Lightbulb : Puzzle;
  return <Icon className="size-6" aria-hidden="true" />;
}

/** "Try today" on the Feed (CR4, Final-01-Feed): the amber card in place of
 *  Today's idea. The idea's photo or its category's icon, the idea in bold,
 *  and Tried it, which reads "See how everyone did" once you've answered.
 *  `className` adds to the card's own (the Feed hides it at desk-wide, CD4). */
export function TryTodayCard({ idea, photo, className = "" }: { idea: TodaysIdea; photo: string | null; className?: string }) {
  const { t } = useTranslation();
  return (
    <section className={`flex items-center gap-3 rounded-[18px] px-3.5 py-3 ${className}`} style={{ background: K.amberBg, color: K.forest }} data-testid="try-today">
      <span className="grid size-[52px] shrink-0 place-items-center overflow-hidden rounded-[14px]" style={{ background: "#fff6dc", color: K.amberText }}>
        {photo ? <img src={photo} alt="" loading="lazy" className="size-full object-cover" /> : <CategoryIcon category={idea.category} />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-[11px] font-[700] uppercase tracking-[0.08em]" style={{ color: K.amberText }}>{t("flock.feed.tryToday", "Try today")}</span>
        <p className="m-0 line-clamp-3 text-[15px] font-[700] leading-[1.25]">{idea.title}</p>
      </div>
      <Link to="/flock/idea" data-testid="tried-it" data-takes-part
        className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-full px-3 text-center text-[13px] font-[600] text-white"
        style={{ background: K.forest, maxWidth: 120 }}>
        {idea.my_outcome ? t("flock.feed.seeHow", "See how everyone did") : t("flock.feed.triedIt", "Tried it")}
      </Link>
    </section>
  );
}

