// What the invite page and the gift page share: what the Flock is, where it
// lives, and the code. Wording by Brittany, Jan 1, 2027.
import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";
import { K, KyaCard, KyaField } from "@/components/kya";

/** What the Flock is, in three lines, and where it lives. */
export function AboutTheFlock() {
  const { t } = useTranslation();
  const lines: [string, string][] = [
    [t("entrance.talk", "Talk with other bird people"), t("entrance.talkLine", "Ask questions and share how your birds are doing.")],
    [t("entrance.journeys", "Follow along on journeys"), t("entrance.journeysLine", "See training and care goals, step by step.")],
    [t("entrance.chapter", "Find your chapter"), t("entrance.chapterLine", "Meet people in your part of the country.")],
  ];
  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-4 rounded-[20px] bg-white p-5" data-testid="entrance-about">
        {lines.map(([title, line]) => (
          <li key={title} className="flex items-start gap-3">
            <span className="mt-[1px] grid size-6 shrink-0 place-items-center rounded-full" style={{ background: K.forest, color: K.lime }} aria-hidden="true">
              <Check className="size-3.5" strokeWidth={3} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-[700] leading-[1.3]" style={{ color: K.forest }}>{title}</span>
              <span className="mt-0.5 block text-[15px] leading-[1.45]" style={{ color: K.ink }}>{line}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="m-0 px-1 text-[15px] leading-[1.5]" style={{ color: K.ink }}>
        {t("entrance.lives", "The Flock lives inside Kya & Co., our free bird care app. One free account gets you both.")}
      </p>
    </>
  );
}

export function NextYouSignIn() {
  const { t } = useTranslation();
  return (
    <p className="m-0 text-center text-[13.5px] leading-[1.45]" style={{ color: K.quiet }}>
      {t("entrance.next", "Next, you'll sign in or create a free Kya & Co. account. You don't need a card.")}
    </p>
  );
}

export function EntranceCode({ id, label, placeholder, value, error, onChange }: {
  id: string; label: string; placeholder?: string; value: string; error: string | null; onChange: (v: string) => void;
}) {
  return (
    <KyaCard className="p-5">
      <KyaField id={id} label={label} value={value} placeholder={placeholder} maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value.toUpperCase())} className="font-[700] tracking-[0.06em]" />
      {error && <p id={`${id}-error`} role="alert" data-testid="entrance-error" className="m-0 mt-2 text-[14px] font-[600] leading-[1.45]" style={{ color: K.red }}>{error}</p>}
    </KyaCard>
  );
}
