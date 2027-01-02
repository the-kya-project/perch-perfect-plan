import { useTranslation } from "react-i18next";
import { K, KyaCard, KyaSwitch } from "@/components/kya";
import { MAX_SECONDS, clipWindow, clockTime } from "@/lib/cardVideo";
import type { CardFormat, CardVideoState } from "@/lib/useCardVideo";

// Save as a video (share card customization, PR 3): when the card uses a clip,
// "Picture / Video" picks the format; Video makes an MP4 on the phone with the
// card around the clip, clip sound on (with a switch), up to 30 seconds from
// "Start at". A phone that can't make video just doesn't offer it, and the
// card saves as a picture. Copy is provisional (plan, section 7).

/** Picture / Video, Clip sound and Start at, shown when the card uses a clip. */
export function ShareCardVideoControls({ v }: { v: CardVideoState }) {
  const { t } = useTranslation();
  if (!v.available) return null;
  const seg = (f: CardFormat, label: string) => (
    <button type="button" onClick={() => v.setFormat(f)} aria-pressed={v.format === f} data-testid={`card-format-${f}`}
      className="min-h-[36px] flex-1 rounded-full text-[14px] font-[700]"
      style={v.format === f ? { background: K.forest, color: "#fff" } : { color: K.forest }}>{label}</button>
  );
  const long = (v.duration ?? 0) > MAX_SECONDS;
  return (
    <>
      <div className="flex rounded-full border bg-white p-[3px]" style={{ borderColor: "#c9d3c8" }} data-testid="card-format">
        {seg("picture", t("flock.journeys.shareCard.video.picture", "Picture"))}
        {seg("video", t("flock.journeys.shareCard.video.video", "Video"))}
      </div>
      {v.video && (v.hasSound || long) && (
        <KyaCard>
          {v.hasSound && (
            <div className="flex min-h-[52px] items-center gap-3 px-4" data-testid="card-sound">
              <span className="min-w-0 flex-1 text-[15px] font-[700]">{t("flock.journeys.shareCard.video.sound", "Clip sound")}</span>
              <KyaSwitch checked={v.sound} onChange={v.setSound} label={t("flock.journeys.shareCard.video.sound", "Clip sound")} />
            </div>
          )}
          {long && (
            <label className="block px-4 py-3" style={{ borderTop: v.hasSound ? `1px solid ${K.line}` : undefined }} data-testid="card-start">
              <span className="block text-[15px] font-[700]">
                {t("flock.journeys.shareCard.video.startAt", "Start at {{time}}", { time: clockTime(clipWindow(v.duration!, v.start).start) })}
              </span>
              <input type="range" min={0} max={Math.max(0, Math.floor(v.duration! - MAX_SECONDS))} step={1} value={Math.floor(clipWindow(v.duration!, v.start).start)}
                onChange={(e) => v.setStart(Number(e.target.value))} className="mt-2 w-full" style={{ accentColor: K.forest }} data-testid="card-start-range" />
            </label>
          )}
        </KyaCard>
      )}
    </>
  );
}

/** "Making your video… 62%" with Cancel, or the line that says it's ready / why it isn't. */
export function ShareCardVideoStatus({ v }: { v: CardVideoState }) {
  const { t } = useTranslation();
  if (!v.video) return null;
  if (v.making !== null) {
    return (
      <KyaCard>
        <div className="p-4" data-testid="card-video-making" role="status">
          <div className="text-[15px] font-[700]">{t("flock.journeys.shareCard.video.making", "Making your video… {{percent}}%", { percent: v.making })}</div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full" style={{ background: "#d4ddd3" }}>
            <div className="h-full" style={{ width: `${v.making}%`, background: K.forest }} />
          </div>
          <p className="m-0 mt-2.5 text-[13px] leading-[1.45]" style={{ color: K.quiet }}>
            {t("flock.journeys.shareCard.video.keepOpen", "Keep this screen open while it finishes.")}
          </p>
          <button type="button" onClick={v.cancel} data-testid="card-video-cancel"
            className="mt-3 min-h-[44px] w-full rounded-full text-[15px] font-[700]" style={{ background: "#fff", color: K.forest, border: "1px solid #c9d3c8" }}>
            {t("flock.journeys.shareCard.video.cancel", "Cancel")}
          </button>
        </div>
      </KyaCard>
    );
  }
  const line = (text: string, testId: string, alert = false) => (
    <p role={alert ? "alert" : "status"} className="m-0 text-[13px] leading-[1.45]" style={{ color: alert ? K.ink : K.quiet }} data-testid={testId}>{text}</p>
  );
  if (v.failed || v.sourceState === "unavailable") {
    return (
      <div className="flex flex-col items-start gap-2">
        {line(t("flock.journeys.shareCard.video.failed", "We couldn't make the video. Try again, or save it as a picture."), "card-video-failed", true)}
        <button type="button" onClick={() => void v.retry()} data-testid="card-video-retry"
          className="min-h-[44px] rounded-full px-5 text-[15px] font-[700]" style={{ background: "#fff", color: K.forest, border: "1px solid #c9d3c8" }}>
          {t("flock.journeys.clip.retry", "Try again")}
        </button>
      </div>
    );
  }
  if (v.sourceState === "preparing") return line(t("flock.journeys.clip.processing", "Getting the clip ready…"), "card-video-preparing");
  if (v.readyNow) return line(t("flock.journeys.shareCard.video.ready", "Your video is ready."), "card-video-ready");
  return line(t("flock.journeys.shareCard.video.limit", "Videos use up to 30 seconds of the clip."), "card-video-limit");
}
