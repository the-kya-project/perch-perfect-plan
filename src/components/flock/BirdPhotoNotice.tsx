import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { K, KyaHeading } from "@/components/kya";
import { getMyPhotoProblems } from "@/lib/flockMedia.functions";

const KEY = "kya_photo_notice_closed";

/** Tells an owner that members can't see a bird's photo because we couldn't
 *  take its location and camera details out. On the Feed it can be closed (on
 *  this device, for those birds); on Edit profile it stays until it's fixed. */
export function BirdPhotoNotice({ canClose = false }: { canClose?: boolean }) {
  const { t } = useTranslation();
  const read = useServerFn(getMyPhotoProblems);
  const { data: birds = [] } = useQuery({ queryKey: ["flock", "my-photo-problems"], staleTime: 30 * 60_000, queryFn: () => read() });
  const [closed, setClosed] = useState<string[]>([]);
  useEffect(() => { try { setClosed(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { /* shows again */ } }, []);
  const list = canClose ? birds.filter((b) => !closed.includes(b.id)) : birds;
  const close = (id: string) => {
    const next = [...closed, id];
    setClosed(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* closed until they come back */ }
  };
  return (
    <>
      {list.map((b) => (
        <section key={b.id} data-testid="bird-photo-notice" className="relative flex flex-col gap-2 rounded-[20px] bg-white p-5" style={{ border: `1px solid ${K.line}` }}>
          <KyaHeading size={20} className="pr-10">{t("flock.photoNotice.title", "Members can't see {{name}}'s photo", { name: b.name })}</KyaHeading>
          <p className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>
            {t("flock.photoNotice.line", "We couldn't remove its location and camera details, so we don't show it in the Flock. Your photo is safe and still in the care app. To show one here, add a different photo.")}
          </p>
          <Link to="/birds/$birdId" params={{ birdId: b.id }} className="inline-flex min-h-[44px] items-center text-[15px] font-[700] underline underline-offset-4" style={{ color: K.forest }}>
            {t("flock.photoNotice.change", "Change the photo")}
          </Link>
          {canClose && (
            <button type="button" onClick={() => close(b.id)} aria-label={t("common.close", "Close")} className="absolute right-2 top-2 grid size-11 place-items-center" style={{ color: K.quiet }}>
              <X className="size-5" aria-hidden="true" />
            </button>
          )}
        </section>
      ))}
    </>
  );
}
