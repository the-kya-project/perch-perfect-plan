import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";
import { DayBadge } from "@/components/flock/JourneyParts";
import { yourJourneyLine } from "@/components/flock/JourneysDesktop";
import type { YourJourney } from "@/lib/journeyData";
import { journeyDay, journeyDays } from "@/lib/journeys";

/** One of your journeys: Day N (or how it ended), the bird and skill, and
 *  where it stands. */
export function YourJourneyRow({ j }: { j: YourJourney }) {
  const { t } = useTranslation();
  const skill = j.template?.name ?? j.custom_name ?? "";
  const line = yourJourneyLine(t, j);
  return (
    <Link to="/flock/journeys/$journeyId" params={{ journeyId: j.id }} data-your-journey={j.id} data-status={j.status}
      className="flex min-h-[60px] items-center gap-3 rounded-[14px] bg-white px-3 py-2" style={{ color: K.forest }}>
      <DayBadge day={j.status === "active" || j.status === "paused" ? journeyDay(j.started_at) : journeyDays(j.started_at, j.finished_at)} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-[700]">{j.bird?.name ?? ""} · {skill}</span>
        <span className="text-[12.5px]" style={{ color: K.quiet }}>{line}</span>
      </span>
      <ChevronRight className="size-[18px] shrink-0" aria-hidden="true" />
    </Link>
  );
}
