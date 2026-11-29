import { useRef, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, Play } from "lucide-react";
import { K, KyaCard, KyaHeading, KyaSheet } from "@/components/kya";
import { possessive } from "@/lib/journeys";
import { PAGE_SIZE, sourceLabel, type SourceLabel, type ShareCardItem } from "@/lib/shareCardMedia";
import type { CardPicture } from "@/lib/shareCardPicture";

// The share card's picture row and its "Choose a photo or clip" sheet (share
// card customization, PR 1; mockup: docs/flock/mockups/share-card-customization/).
// Copy is provisional (docs/share-card-customization.md, section 7) until
// Brittany approves it.

type T = (k: string, d: string, o?: Record<string, unknown>) => string;

/** The words for each label (provisional, section 7). Static calls, so the
 *  string catalog sees every key. */
function labelText(t: T, label: SourceLabel): string {
  switch (label) {
    case "journal": return t("flock.journeys.shareCard.media.journal", "Journal");
    case "moment": return t("flock.journeys.shareCard.media.moment", "Moment");
    case "care_plan": return t("flock.journeys.shareCard.media.carePlan", "Care plan");
    case "profile": return t("flock.journeys.shareCard.media.profile", "Profile");
  }
}

function dayOf(iso: string, lang: string): string {
  return new Date(iso).toLocaleDateString(lang, { month: "short", day: "numeric" });
}

/** "Step up · Nov 27", "Journal · Nov 2", "Care plan · Oct 9", "Profile", "Camera roll". */
function detailLine(t: T, p: CardPicture, lang: string): string {
  if (p.from === "roll") return t("flock.journeys.shareCard.media.cameraRoll", "Camera roll");
  const { item } = p;
  const date = dayOf(item.at, lang);
  if (item.source === "journey") return t("flock.journeys.shareCard.media.skillOn", "{{skill}} · {{date}}", { skill: item.skill ?? "", date });
  const label = sourceLabel(item.source)!;
  if (label === "profile") return labelText(t, label);
  return t("flock.journeys.shareCard.media.labelOn", "{{label}} · {{date}}", { label: labelText(t, label), date });
}

function Thumb({ url, clip, size }: { url: string | null; clip: boolean; size: number }) {
  return (
    <span className="relative block shrink-0 overflow-hidden rounded-[10px]" style={{ width: size, height: size, background: K.forest }}>
      {url && <img src={url} alt="" className="block size-full object-cover" loading="lazy" />}
      {clip && <span className="absolute inset-0 grid place-items-center text-white" style={{ textShadow: "0 1px 3px rgba(0,0,0,.6)" }}><Play className="size-4 fill-current" aria-hidden="true" /></span>}
    </span>
  );
}

/** The row under the card: what it's using, and Change. */
export function ShareCardImageRow({ picture, birdName, onChange, onAdjust }: { picture: CardPicture | null; birdName: string; onChange: () => void; onAdjust?: () => void }) {
  const { t, i18n } = useTranslation();
  const clip = picture ? (picture.from === "roll" ? picture.kind === "clip" : picture.item.kind === "clip") : false;
  const thumb = picture ? (picture.from === "roll" ? picture.url : picture.item.thumb) : null;
  const name = possessive(birdName, i18n.language);
  return (
    <KyaCard>
      <div className="flex min-h-[64px] items-center gap-3 px-4 py-2" data-testid="card-image-row">
        <Thumb url={thumb} clip={clip} size={44} />
        <div className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-[700]">
            {clip
              ? t("flock.journeys.shareCard.media.clip", "{{name}} clip", { name })
              : t("flock.journeys.shareCard.media.photo", "{{name}} photo", { name })}
          </span>
          {picture && <span className="block truncate text-[13px]" style={{ color: K.quiet }}>{detailLine(t, picture, i18n.language)}</span>}
        </div>
        <button type="button" onClick={onChange} data-testid="card-image-change"
          className="min-h-[44px] px-1 text-[14px] font-[700] underline underline-offset-[3px]" style={{ color: K.forest }}>
          {t("flock.journeys.shareCard.media.change", "Change")}
        </button>
      </div>
      {onAdjust && (
        <button type="button" onClick={onAdjust} data-testid="card-framing-open"
          className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2 text-left" style={{ borderTop: `1px solid ${K.line}`, color: K.forest }}>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-[700]">{t("flock.journeys.shareCard.framing.row", "Adjust framing")}</span>
            <span className="block text-[13px]" style={{ color: K.quiet }}>
              {t("flock.journeys.shareCard.framing.rowLine", "Move and zoom so {{name}} isn't cut off", { name: birdName })}
            </span>
          </span>
          <ChevronRight className="size-[18px] shrink-0" style={{ color: K.quiet }} aria-hidden="true" />
        </button>
      )}
    </KyaCard>
  );
}

/** "Choose a photo or clip": the bird's record, newest first, and the camera roll. */
export function ShareCardImageSheet({ open, items, loading, birdName, selectedKey, onPick, onPickFile, onClose }: {
  open: boolean;
  items: ShareCardItem[];
  loading: boolean;
  birdName: string;
  selectedKey: string | null;
  onPick: (item: ShareCardItem) => void;
  onPickFile: (file: File) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [shown, setShown] = useState(PAGE_SIZE);
  const fileRef = useRef<HTMLInputElement>(null);
  const name = possessive(birdName, i18n.language);
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) onPickFile(f);
  };
  return (
    <KyaSheet open={open} onClose={onClose} closeLabel={t("flock.region.close", "Close")}
      title={<KyaHeading as="h2" size={22}>{t("flock.journeys.shareCard.media.sheetTitle", "Choose a photo or clip")}</KyaHeading>}>
      <div data-testid="card-image-sheet">
        {items.length > 0 && (
          <p className="m-0 text-[14px]" style={{ color: K.quiet }}>
            {t("flock.journeys.shareCard.media.sheetLine", "{{name}} photos and clips, newest first", { name })}
          </p>
        )}
        {!loading && items.length === 0 && (
          <p className="m-0 text-[14px] leading-[1.45]" style={{ color: K.quiet }} data-testid="card-image-empty">
            {t("flock.journeys.shareCard.media.empty", "No photos or clips for {{name}} yet. Choose one from your camera roll.", { name: birdName })}
          </p>
        )}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {items.slice(0, shown).map((item) => {
            const label = sourceLabel(item.source);
            const selected = item.key === selectedKey;
            return (
              <button key={item.key} type="button" onClick={() => onPick(item)} aria-pressed={selected} data-testid="card-image-item" data-key={item.key}
                className="relative aspect-square overflow-hidden rounded-[10px] active:scale-[0.98]"
                style={{ background: K.forest, outline: selected ? `3px solid ${K.forest}` : undefined, outlineOffset: -3 }}>
                {item.thumb && <img src={item.thumb} alt="" className="block size-full object-cover" loading="lazy" />}
                {item.kind === "clip" && <span className="absolute inset-0 grid place-items-center text-white" style={{ textShadow: "0 1px 3px rgba(0,0,0,.6)" }}><Play className="size-5 fill-current" aria-hidden="true" /></span>}
                {label && <span className="absolute left-1.5 top-1.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[10.5px] font-[700]" style={{ color: K.forest }}>{labelText(t, label)}</span>}
                <span className="sr-only">{item.kind === "clip" ? item.skill ?? "" : ""} {dayOf(item.at, i18n.language)}</span>
              </button>
            );
          })}
        </div>
        {items.length > shown && (
          <button type="button" onClick={() => setShown((n) => n + PAGE_SIZE)} data-testid="card-image-more"
            className="mt-2 min-h-[44px] w-full text-[14px] font-[700]" style={{ color: K.quiet }}>
            {t("flock.journeys.shareCard.media.more", "Show more")}
          </button>
        )}
        <button type="button" onClick={() => fileRef.current?.click()} data-testid="card-image-roll"
          className="mt-3 min-h-[48px] w-full rounded-full border-2 text-[15px] font-[700]" style={{ borderColor: K.forest, color: K.forest }}>
          {t("flock.journeys.shareCard.media.cameraRollButton", "Choose from your camera roll")}
        </button>
        <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={onFile} data-testid="card-image-file" />
      </div>
    </KyaSheet>
  );
}
