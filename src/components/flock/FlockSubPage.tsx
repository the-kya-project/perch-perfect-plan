import { useId, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { KyaBackRow, KyaBody, KyaHeader, KyaTitle } from "@/components/kya";
import { DeskTask } from "@/components/flock/DeskTask";
import { FLOCK_DESK_PAGE } from "@/lib/flockNav";

/** An inner Community screen (You, a member, a bird, the members list): the
 *  care app's forest header with Back, a title and line, then the mist body.
 *  Back goes back, or to `fallback` when this was opened directly. In a
 *  desktop window both are as wide as the Feed's column (backlog CD8). With
 *  `dialog` (a task: Post an update, starting a journey) it's a centered
 *  dialog in a desktop window instead (backlog CD5, DeskTask), Back closing
 *  it; everywhere else it looks exactly the same. */
export function FlockSubPage({ title, line, fallback, right, dialog, onBack, children }: {
  title: ReactNode;
  line?: ReactNode;
  fallback: string;
  right?: ReactNode;
  dialog?: boolean;
  /** In place of going back (a form that isn't its own address). */
  onBack?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const titleId = useId();
  const back = () => {
    if (onBack) onBack();
    else if (typeof window !== "undefined" && window.history.length > 1) router.history.back();
    else void router.navigate({ to: fallback });
  };
  const page = (
    <>
      <KyaHeader className={dialog ? "desk:max-w-none" : FLOCK_DESK_PAGE}>
        <KyaBackRow label={t("headers.back", "Back")} onBack={back} right={right} />
        <KyaTitle title={dialog ? <span id={titleId}>{title}</span> : title} line={line} />
      </KyaHeader>
      <KyaBody className={dialog ? "desk:max-w-none" : FLOCK_DESK_PAGE}>{children}</KyaBody>
    </>
  );
  return dialog ? <DeskTask onClose={back} labelledBy={titleId}>{page}</DeskTask> : page;
}
