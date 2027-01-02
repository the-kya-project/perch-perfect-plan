import { useState } from "react";
import { useTranslation } from "react-i18next";
import { K, KyaHeading, KyaSheet } from "@/components/kya";
import { spaceLabel } from "@/components/flock/SpacesSheet";
import { setPostPinned, useAdminPins, useInvalidatePosts } from "@/lib/flockPostData";
import { MAX_PINS, type PinSpace } from "@/lib/flockPosts";

/** An admin tried to pin a third post: unpin one first. Lists the space's pins,
 *  the one waiting for review included, since that one isn't at the top of the
 *  space to be found and still takes a place. */
export function PinLimitSheet({ space, onPin, onClose }: { space: PinSpace; onPin: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const invalidate = useInvalidatePosts();
  const { data } = useAdminPins(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const pins = (data ?? []).filter((p) => p.space === space);
  const room = !!data && pins.length < MAX_PINS;
  const unpin = async (id: string) => {
    setBusy(id);
    setError(false);
    try { await setPostPinned(id, false); await invalidate(); }
    catch { setError(true); }
    finally { setBusy(null); }
  };
  return (
    <KyaSheet onClose={onClose} closeLabel={t("flock.region.close", "Close")}
      title={<KyaHeading size={23}>{t("flock.posts.pinFullTitle", "Unpin a post first")}</KyaHeading>}>
      <div className="flex flex-col gap-3" data-testid="pin-limit">
        <p className="m-0 text-[15px] leading-[1.5]" style={{ color: K.ink }}>
          {t("flock.posts.pinFullLine", "{{space}} can have two pinned posts at a time. Unpin one to make room for this one.", { space: spaceLabel(t, space) })}
        </p>
        {pins.map((p) => (
          <div key={p.post_id} className="flex items-center gap-3 rounded-[14px] py-2.5 pl-4 pr-2.5" style={{ background: K.mist, color: K.forest }} data-pin={p.post_id}>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-[15px] font-[700]">{p.title ?? p.excerpt}</span>
              <span className="text-[13px]" style={{ color: K.quiet }}>
                {[p.author_name ?? t("flock.posts.member", "A member"), p.shown ? null : p.status === "live"
                  ? t("flock.posts.pinHidden", "Not showing right now") : t("flock.posts.status.pending", "Waiting for review")].filter(Boolean).join(" · ")}
              </span>
            </span>
            <button type="button" disabled={busy !== null} onClick={() => void unpin(p.post_id)}
              aria-label={t("flock.posts.unpinAria", "Unpin {{post}}", { post: p.title ?? p.excerpt })}
              className="min-h-[44px] shrink-0 rounded-full border bg-white px-4 text-[14px] font-[700] disabled:opacity-60" style={{ borderColor: "#c9d3c8" }}>
              {t("flock.posts.unpinShort", "Unpin")}
            </button>
          </div>
        ))}
        {error && <p role="alert" className="m-0 text-[14px]" style={{ color: K.red }}>{t("flock.posts.unpinError", "We couldn't unpin that. Try again.")}</p>}
        <button type="button" disabled={!room || busy !== null} onClick={onPin} data-testid="pin-now"
          className="min-h-[52px] rounded-full text-[16px] font-[700] text-white disabled:opacity-50" style={{ background: K.forest }}>
          {t("flock.posts.pinNow", "Pin this post")}
        </button>
      </div>
    </KyaSheet>
  );
}
