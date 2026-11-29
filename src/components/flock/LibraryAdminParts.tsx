// Small pieces shared by the library's admin screens (Flock code only).
import { useRef, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Camera } from "lucide-react";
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
export function CoverRow({ url, has, busy, disabled, onPick, onRemove, testId }: {
  url?: string; has: boolean; busy: boolean; disabled: boolean; onPick: (f: File) => void; onRemove: () => void; testId: string;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center gap-3 rounded-[16px] bg-white p-3" style={{ border: `1px solid ${K.line}` }} data-testid={testId}>
      <input ref={ref} type="file" accept="image/*" className="hidden" data-testid={`${testId}-input`}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPick(f); }} />
      <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-[12px]" style={{ background: K.mist, color: K.forest }}>
        {url ? <img src={url} alt="" className="size-full object-cover" /> : <Camera className="size-5" aria-hidden="true" />}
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
