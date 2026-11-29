import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CalendarDays } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FlockBody, FlockHeader } from "@/components/FlockShell";
import { FlockEmpty } from "@/components/flock/FlockChips";
import { useMyProfile } from "@/lib/flockData";

// Events, from the side menu (backlog CR2). Events belong to chapters, so a
// member with a chapter goes to its Events tab; with no chapter yet there's
// nothing to list, and this says so. There's no Flock-wide events page.
export const Route = createFileRoute("/_authenticated/flock/events/")({
  component: FlockEvents,
});

function FlockEvents() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: me, isLoading } = useMyProfile();
  const hasChapter = !!me?.region_slug && me.region_slug !== "other";
  useEffect(() => {
    if (hasChapter) void navigate({ to: "/flock/chapter", search: { tab: "events" }, replace: true });
  }, [hasChapter, navigate]);
  return (
    <>
      <FlockHeader title={t("flock.chapter.events", "Events")} />
      <FlockBody>
        {!isLoading && !hasChapter && (
          <FlockEmpty icon={<CalendarDays className="size-6" />} title={t("flock.events.comingSoonTitle", "Events are coming soon")}>
            {t("flock.events.comingSoon", "Meetups and online get-togethers happen in chapters. Once you choose your region, your chapter's events will be listed here.")}
          </FlockEmpty>
        )}
      </FlockBody>
    </>
  );
}
