// Small pieces shared by the library's admin screens (Flock code only).
import { useId, useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Camera } from "lucide-react";
import { FocusImg } from "@/components/flock/LibraryParts";
import { focusFromPoint, nudgeFocus } from "@/lib/flockLibraryRules";
import { useTranslation } from "react-i18next";
import { K } from "@/components/kya";

/** Move up / Move down, as two small round buttons. */
export function OrderButtons({ first, last, disabled, onMove, name }: { first: boolean; last: boolean; disabled: boolean; onMove: (dir: -1 | 1) => void; name: string }) {
  const { t } = useTranslation();
  const btn = "grid size-10 place-items-center rounded-full disabled:opacity-30";
  return (
    <span className="flex shrink-0 gap-1">
      <button type="button" className={btn} style={{ border: `1.5px solid ${K.line}`, color: K.forest }} disabled={disabled || first} onClick={() => onMove(-1)}
        aria-label={t("flock.libraryAdmin.moveUp", "Move {{name}} up", { name })} data-testid="move-up"><ArrowUp className="size-4" aria-hidden="true" /></button>
      <button type="button" className={btn} style={{ border: `1.5px solid ${K.line}`, color: K.forest }} disabled={disabled || last} onClick={() => onMove(1)}
        aria-label={t("flock.libraryAdmin.moveDown", "Move {{name}} down", { name })} data-testid="move-down"><ArrowDown className="size-4" aria-hidden="true" /></button>
    </span>
  );
}

/** A cover photo row: the picture (or a camera), what's there, Add/Replace
 *  and Remove. The caller uploads and keeps track of the path. */
export function CoverRow({ url, x, y, has, busy, disabled, onPick, onRemove, testId }: {
  url?: string; x?: number | null; y?: number | null; has: boolean; busy: boolean; disabled: boolean; onPick: (f: File) => void; onRemove: () => void; testId: string;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center gap-3 rounded-[16px] bg-white p-3" style={{ border: `1px solid ${K.line}` }} data-testid={testId}>
      <input ref={ref} type="file" accept="image/*" className="hidden" data-testid={`${testId}-input`}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPick(f); }} />
      <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-[12px]" style={{ background: K.mist, color: K.forest }}>
        {url ? <FocusImg url={url} x={x} y={y} className="absolute inset-0 size-full object-cover" /> : <Camera className="size-5" aria-hidden="true" />}
      </span>
      <span className="flex-1 text-[14.5px] font-[700]" style={{ color: K.forest }}>
        {busy ? t("flock.libraryAdmin.uploading", "Uploading…") : has ? t("flock.libraryAdmin.coverAdded", "Cover photo added") : t("flock.libraryAdmin.noCover", "No cover photo")}
      </span>
      <SmallButton onClick={() => ref.current?.click()} disabled={disabled}>{has ? t("flock.libraryAdmin.replace", "Replace") : t("flock.libraryAdmin.add", "Add")}</SmallButton>
      {has && <SmallButton onClick={onRemove} disabled={disabled}>{t("flock.libraryAdmin.remove", "Remove")}</SmallButton>}
    </div>
  );
}

export function SmallButton({ onClick, disabled, children, testId }: { onClick: () => void; disabled?: boolean; children: ReactNode; testId?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} data-testid={testId}
      className="min-h-[40px] rounded-full px-3.5 text-[14px] font-[700] disabled:opacity-45" style={{ border: `1.5px solid ${K.line}`, color: K.forest }}>
      {children}
    </button>
  );
}

/** A labelled multi-line box, styled like the library form's. */
export function TextBox({ id, label, value, max, rows, hint, onChange, testId }: {
  id: string; label: string; value: string; max: number; rows: number; hint?: string; onChange: (v: string) => void; testId: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13.5px] font-[700]" style={{ color: K.forest }}>{label}</label>
      <textarea id={id} value={value} maxLength={max} rows={rows} onChange={(e) => onChange(e.target.value)} data-testid={testId}
        className="w-full resize-none rounded-[16px] border-[1.5px] bg-white p-3.5 text-[16px] outline-none focus:border-[#2d6a4f]" style={{ borderColor: "#d5dfd5", color: K.forest }} />
      {hint && <p className="m-0 px-1 text-[13px] leading-[1.4]" style={{ color: K.quiet }}>{hint}</p>}
    </div>
  );
}

/** Tap (or drag) the part of a cover that matters most; every crop keeps it
 *  in view. Shows the whole photo with a marker, then the shapes it's cut to:
 *  the Library's wide tile, a page header and a square thumbnail. Arrow keys
 *  move the point too (5 at a time, 1 with Shift). x, y: 0–100, null = the
 *  middle. */
export function FocusPicker({ url, x, y, onChange, wideLabel, testId }: {
  url: string; x: number | null; y: number | null; onChange: (x: number | null, y: number | null) => void; wideLabel: string; testId: string;
}) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const hintId = useId();
  const px = x ?? 50, py = y ?? 50;
  const place = (e: PointerEvent<HTMLDivElement>) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const p = focusFromPoint(r, e.clientX, e.clientY);
    onChange(p.x, p.y);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 1 : 5;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    onChange(nudgeFocus(x, m[0]), nudgeFocus(y, m[1]));
  };
  const preview = "relative overflow-hidden rounded-[10px]";
  return (
    <div className="flex flex-col gap-2.5 rounded-[16px] bg-white p-3" style={{ border: `1px solid ${K.line}` }} data-testid={testId}>
      <span className="text-[14.5px] font-[700]" style={{ color: K.forest }}>{t("flock.libraryAdmin.focusLabel", "Focus point")}</span>
      <div ref={box} role="group" tabIndex={0} aria-describedby={hintId} data-testid={`${testId}-photo`} data-focus={`${px},${py}`}
        aria-label={t("flock.libraryAdmin.focusAria", "Focus point: {{x}}% across, {{y}}% down", { x: px, y: py })}
        className="relative mx-auto w-fit max-w-full cursor-crosshair touch-none select-none overflow-hidden rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-[#2d6a4f]"
        onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); place(e); }}
        onPointerMove={(e) => { if (dragging.current) place(e); }}
        onPointerUp={() => { dragging.current = false; }}
        onPointerCancel={() => { dragging.current = false; }}
        onKeyDown={onKey}>
        <img src={url} alt="" draggable={false} className="block max-h-[320px] w-auto max-w-full" />
        <span aria-hidden="true" className="pointer-events-none absolute size-9 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ left: `${px}%`, top: `${py}%`, border: "3px solid #fff", boxShadow: "0 0 0 2px rgba(18,41,31,.55), 0 2px 8px rgba(0,0,0,.35)" }} data-testid={`${testId}-marker`} />
      </div>
      <p id={hintId} className="m-0 text-[13px] leading-[1.4]" style={{ color: K.quiet }}>
        {t("flock.libraryAdmin.focusHint", "Tap the part that matters most, like a face. Every crop keeps it in view.")}
      </p>
      <div className="flex flex-wrap items-end gap-3" aria-label={t("flock.libraryAdmin.focusPreviews", "How it will look")}>
        <figure className="m-0 flex flex-col gap-1">
          <div className={`${preview} h-24 w-44`}><FocusImg url={url} x={x} y={y} className="absolute inset-0 size-full object-cover" testId={`${testId}-preview`} /></div>
          <figcaption className="text-[12px]" style={{ color: K.quiet }}>{wideLabel}</figcaption>
        </figure>
        <figure className="m-0 flex flex-col gap-1">
          <div className={`${preview} size-[76px]`}><FocusImg url={url} x={x} y={y} className="absolute inset-0 size-full object-cover" /></div>
          <figcaption className="text-[12px]" style={{ color: K.quiet }}>{t("flock.libraryAdmin.focusSquare", "In lists")}</figcaption>
        </figure>
      </div>
      <figure className="m-0 flex flex-col gap-1">
        <div className={`${preview} h-28 w-full`}><FocusImg url={url} x={x} y={y} className="absolute inset-0 size-full object-cover" /></div>
        <figcaption className="text-[12px]" style={{ color: K.quiet }}>{t("flock.libraryAdmin.focusHeader", "At the top of its page")}</figcaption>
      </figure>
      {(x != null || y != null) && (
        <button type="button" onClick={() => onChange(null, null)} className="min-h-[36px] self-start text-[13.5px] font-[700]" style={{ color: K.moss }} data-testid={`${testId}-reset`}>
          {t("flock.libraryAdmin.focusReset", "Back to the middle")}
        </button>
      )}
    </div>
  );
}
