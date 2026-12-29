// Where a rescue adopter stands before their free months start, and why nothing
// has started yet: on the Join screen and Membership. Draft wording
// (docs/REVIEW_QUEUE.md).
import { Gift } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";
import { RESCUE_MONTHS } from "@/lib/flockRescue";

export function RescueWait({ state, months, returning }: {
  state: "pending" | "approved";
  /** The partner's months. Not known on every screen while it's pending. */
  months?: number | null;
  /** A member before: there's no regular trial to add the months to. */
  returning?: boolean;
}) {
  const { t } = useTranslation();
  const count = months ?? RESCUE_MONTHS;
  return (
    <section data-testid="rescue-wait" data-state={state} className="flex items-start gap-3 rounded-[18px] p-4" style={{ background: K.lime, color: K.forest }}>
      <Gift className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-1.5 text-[15px] leading-[1.5]">
        <p className="m-0 font-[700]">{state === "pending"
          ? t("flock.join.rescuePending", "Your adoption is being confirmed")
          : t("flock.join.rescueApproved", "Your rescue adoption is confirmed")}</p>
        <p className="m-0">{!returning ? state === "pending"
          ? months
            ? t("flock.rescue.waitTrial", "Once it's confirmed, usually within a day or two, you can start your free trial with {{count}} months added to it. We wait so you get all of them. Come back here then to join.", { count, defaultValue_one: "Once it's confirmed, usually within a day or two, you can start your free trial with {{count}} month added to it. We wait so you get all of it. Come back here then to join." })
            : t("flock.rescue.waitTrialPlain", "Once it's confirmed, usually within a day or two, you can start your free trial with your adoption's free months added to it. We wait so you get all of them. Come back here then to join.")
          : t("flock.rescue.readyTrial", "Your adoption adds {{count}} months to your free trial. It all starts the day you join.", { count, defaultValue_one: "Your adoption adds {{count}} month to your free trial. It all starts the day you join." })
          : state === "pending" ? t("flock.rescue.waitLine", "Your free membership starts once it's confirmed, usually within a day or two. We wait so you don't lose any of your free months. Come back here then to join.")
          : t("flock.rescue.readyLine", "Your free months start the day you join.")}</p>
      </div>
    </section>
  );
}
