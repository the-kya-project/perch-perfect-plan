// Where a rescue adopter stands before their free months start, and why nothing
// has started yet: on the Join screen and Membership. Draft wording
// (docs/REVIEW_QUEUE.md).
import { Gift } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";

export function RescueWait({ state }: { state: "pending" | "approved" }) {
  const { t } = useTranslation();
  return (
    <section data-testid="rescue-wait" data-state={state} className="flex items-start gap-3 rounded-[18px] p-4" style={{ background: K.lime, color: K.forest }}>
      <Gift className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-1.5 text-[15px] leading-[1.5]">
        <p className="m-0 font-[700]">{state === "pending"
          ? t("flock.join.rescuePending", "Your adoption is being confirmed")
          : t("flock.join.rescueApproved", "Your rescue adoption is confirmed")}</p>
        <p className="m-0">{state === "pending"
          ? t("flock.rescue.waitLine", "Your free membership starts once it's confirmed, usually within a day or two. We wait so you don't lose any of your free months. Come back here then to join.")
          : t("flock.rescue.readyLine", "Your free months start the day you join.")}</p>
      </div>
    </section>
  );
}
