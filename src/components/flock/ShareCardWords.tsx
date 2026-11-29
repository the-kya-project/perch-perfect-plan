import { useTranslation } from "react-i18next";
import { K, KyaCard } from "@/components/kya";
import { TITLE_MAX, limitTitle, titleLength } from "@/lib/cardWords";

// Edit the card's words (share card customization, PR 4): the card's title
// line, up to 60 characters, with Reset back to the card's own words. Copy is
// provisional (not in the plan's section 7).
export function ShareCardWords({ value, edited, onChange, onReset }: {
  value: string;
  edited: boolean;
  onChange: (title: string) => void;
  onReset: () => void;
}) {
  const { t } = useTranslation();
  return (
    <KyaCard>
      <div className="px-4 py-3" data-testid="card-words">
        <div className="flex items-center gap-3">
          <label htmlFor="card-title" className="min-w-0 flex-1 text-[15px] font-[700]">
            {t("flock.journeys.shareCard.words.title", "Card title")}
          </label>
          {edited && (
            <button type="button" onClick={onReset} data-testid="card-title-reset"
              className="min-h-[36px] rounded-full px-3 text-[14px] font-[700]" style={{ color: K.forest, border: "1px solid #c9d3c8", background: "#fff" }}>
              {t("flock.journeys.shareCard.words.reset", "Reset")}
            </button>
          )}
        </div>
        <input id="card-title" type="text" value={value} enterKeyHint="done" autoComplete="off"
          onChange={(e) => onChange(limitTitle(e.target.value))}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
          className="mt-2 min-h-[48px] w-full rounded-[12px] border bg-white px-3 text-[16px]"
          style={{ borderColor: "#c9d3c8", color: K.ink }} data-testid="card-title-input" />
        <p className="m-0 mt-1.5 text-right text-[13px]" style={{ color: K.quiet }} aria-live="polite" data-testid="card-title-count">
          {t("flock.journeys.shareCard.words.count", "{{count}} of {{max}}", { count: titleLength(value), max: TITLE_MAX })}
        </p>
      </div>
    </KyaCard>
  );
}
