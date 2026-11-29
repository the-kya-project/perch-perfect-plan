import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { K, KyaBackRow, KyaCard, KyaHeader, KyaTitle } from "@/components/kya";
import { measureJourneyCard, type CardKind, type CardSize, type CardText } from "@/lib/journeyCard";
import { DEFAULT_FRAMING, MAX_ZOOM, MIN_ZOOM, dragFraming, placePicture, setZoom, zoomFraming, type Framing } from "@/lib/cardFraming";

// Adjust framing (share card customization, PR 2; mockup screen 3): move and
// zoom the card's picture inside its photo frame, so the bird isn't cut off.
// Post and Story each keep their own framing. Copy is provisional
// (docs/share-card-customization.md, section 7).

const FRAME_WIDTH = 300; // the frame on screen, in CSS pixels

export function ShareCardFraming({ open, kind, text, size, onSize, pictureUrl, framings, onFraming, onClose }: {
  open: boolean;
  kind: CardKind;
  text: CardText;
  size: CardSize;
  onSize: (s: CardSize) => void;
  pictureUrl: string | null;
  framings: Record<CardSize, Framing>;
  onFraming: (s: CardSize, f: Framing) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [aspect, setAspect] = useState<number | null>(null); // frame width / height
  const [img, setImg] = useState<{ w: number; h: number } | null>(null);
  const [touched, setTouched] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const framing = framings[size];

  // The frame's shape for this size and text, measured like the card.
  useEffect(() => {
    if (!open) return;
    let gone = false;
    void measureJourneyCard({ kind, size, text }).then((l) => { if (!gone) setAspect(l.photos[0].w / l.photos[0].h); });
    return () => { gone = true; };
    // Only what changes the frame's shape: the title's length, a date line, a name line.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, kind, size, text.title, !!text.date, !!text.member]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  const frame = { x: 0, y: 0, w: FRAME_WIDTH, h: aspect ? FRAME_WIDTH / aspect : FRAME_WIDTH };
  const placed = img ? placePicture(img.w, img.h, frame, framing) : null;

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setTouched(true);
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const ps = pointers.current;
    const prev = ps.get(e.pointerId);
    if (!prev || !img) return;
    if (ps.size === 1) {
      onFraming(size, dragFraming(framing, e.clientX - prev.x, e.clientY - prev.y, img.w, img.h, frame));
    } else if (ps.size === 2) {
      const [a, b] = [...ps.entries()];
      const other = a[0] === e.pointerId ? b[1] : a[1];
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 0) onFraming(size, zoomFraming(framing, after / before));
    }
    ps.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => { pointers.current.delete(e.pointerId); };

  const chip = (s: CardSize, label: string) => (
    <button type="button" onClick={() => onSize(s)} aria-pressed={size === s} data-testid={`framing-size-${s}`}
      className="min-h-[40px] rounded-full px-3.5 text-[13.5px] font-[700]"
      style={size === s ? { background: K.forest, color: "#fff" } : { background: "#fff", color: K.forest, border: "1px solid #c9d3c8" }}>{label}</button>
  );

  return createPortal(
    <div className="setup-frame fixed inset-0 z-[70] overflow-y-auto" style={{ background: K.mist, color: K.forest }} role="dialog" aria-modal="true"
      aria-label={t("flock.journeys.shareCard.framing.title", "Adjust framing")} data-testid="card-framing">
      <KyaHeader>
        <KyaBackRow label={t("headers.back", "Back")} onBack={onClose} />
        <KyaTitle title={t("flock.journeys.shareCard.framing.title", "Adjust framing")} />
      </KyaHeader>
      <div className="mx-auto flex max-w-md flex-col gap-3 px-4 pb-10 pt-5">
        <div className="flex gap-2">
          {chip("post", t("flock.journeys.shareCard.post", "Post"))}
          {chip("story", t("flock.journeys.shareCard.story", "Story"))}
        </div>
        <div className="relative self-center overflow-hidden rounded-[14px]" data-testid="framing-frame" data-zoom={framing.zoom.toFixed(2)}
          data-x={framing.x.toFixed(2)} data-y={framing.y.toFixed(2)}
          style={{ width: frame.w, height: frame.h, background: K.forest, touchAction: "none", cursor: "grab" }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          {pictureUrl && (
            <img src={pictureUrl} alt="" draggable={false} onLoad={(e) => setImg({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              className="pointer-events-none absolute max-w-none select-none"
              style={placed ? { left: placed.x, top: placed.y, width: placed.w, height: placed.h } : { opacity: 0 }} />
          )}
          {!touched && (
            <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12px] font-[700] text-white"
              style={{ background: "rgba(18,41,31,.85)" }}>
              {t("flock.journeys.shareCard.framing.hint", "Drag to move, pinch to zoom")}
            </span>
          )}
        </div>
        <KyaCard>
          <label className="flex min-h-[56px] items-center gap-3 px-4 text-[14px] font-[700]">
            <span>{t("flock.journeys.shareCard.framing.zoom", "Zoom")}</span>
            <input type="range" min={MIN_ZOOM} max={MAX_ZOOM} step={0.01} value={framing.zoom} data-testid="framing-zoom"
              onChange={(e) => { setTouched(true); onFraming(size, setZoom(framing, Number(e.target.value))); }}
              className="min-w-0 flex-1" style={{ accentColor: K.forest }} />
          </label>
        </KyaCard>
        <div className="flex gap-2">
          <button type="button" onClick={() => onFraming(size, DEFAULT_FRAMING)} data-testid="framing-reset"
            className="min-h-[48px] flex-1 rounded-full text-[15px] font-[700]" style={{ background: "#fff", color: K.forest, border: "1px solid #c9d3c8" }}>
            {t("flock.journeys.shareCard.framing.reset", "Reset")}
          </button>
          <button type="button" onClick={onClose} data-testid="framing-done"
            className="min-h-[48px] flex-1 rounded-full text-[15px] font-[700] text-white" style={{ background: K.forest }}>
            {t("flock.journeys.shareCard.framing.done", "Done")}
          </button>
        </div>
        <p className="m-0 text-[13px] leading-[1.45]" style={{ color: K.quiet }}>
          {t("flock.journeys.shareCard.framing.perSize", "Post and Story each keep their own framing.")}
        </p>
      </div>
    </div>,
    document.body,
  );
}
