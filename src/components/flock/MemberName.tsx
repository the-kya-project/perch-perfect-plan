// The name other members see, asked for when someone has none (Dec 29, 2026):
// a field on the join step, and a whole screen for a member who's already
// joined without one. Never prefilled from an email address.
import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { K, KyaHeading } from "@/components/kya";
import { FlockSection } from "@/components/flock/FlockPeople";
import { FLOCK_DESK_PAGE } from "@/lib/flockNav";
import { FLOCK_NAME_QUERY, saveMemberName } from "@/lib/flockJoin";
import { useCareName, useInvalidateFlock } from "@/lib/flockData";
import { defaultDisplayName, memberNameProblem } from "@/lib/flockProfile";

/** What to change, under the field. */
export function MemberNameHint({ problem }: { problem: ReturnType<typeof memberNameProblem> }) {
  const { t } = useTranslation();
  if (!problem) return null;
  return (
    <p role="alert" data-testid="member-name-problem" className="m-0 mt-2 text-[14px] leading-[1.45]" style={{ color: K.red }}>
      {problem === "email"
        ? t("flock.name.notEmail", "Use a name, not an email address.")
        : t("flock.name.needed", "Enter the name you'd like members to see.")}
    </p>
  );
}

export function MemberNameField({ value, onChange, touched }: { value: string; onChange: (v: string) => void; touched: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <FlockSection title={t("flock.name.label", "Your name in the community")}
      hint={t("flock.edit.nameHint", "How members see you. First name and last initial works well.")}>
      <label htmlFor={id} className="sr-only">{t("flock.name.label", "Your name in the community")}</label>
      <input id={id} value={value} maxLength={50} autoComplete="name" required data-testid="member-name" onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-full border-2 bg-white px-[18px] text-[16px] outline-none focus:border-[#1a3d2e]" style={{ borderColor: K.line, color: K.forest }} />
      {touched && <MemberNameHint problem={memberNameProblem(value)} />}
    </FlockSection>
  );
}

/** Shown in place of the community until they've given a name. */
export function MemberNameStep() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const invalidate = useInvalidateFlock();
  const { data: care } = useCareName();
  const [typed, setTyped] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const name = typed ?? defaultDisplayName(care?.first_name, care?.full_name);

  const save = async () => {
    setSaving(true);
    setError(false);
    try {
      await saveMemberName(name);
      qc.setQueryData(FLOCK_NAME_QUERY.queryKey, false);
      await invalidate();
    } catch {
      setError(true);
      setSaving(false);
    }
  };

  return (
    <form className="min-h-[100dvh]" style={{ background: K.mist }} data-testid="flock-name-step"
      onSubmit={(e) => { e.preventDefault(); if (!saving && !memberNameProblem(name)) void save(); }}>
      <header className="text-white" style={{ background: K.forest }}>
        <div className={`mx-auto max-w-md px-5 pb-[46px] pt-[calc(env(safe-area-inset-top)+18px)] ${FLOCK_DESK_PAGE}`}>
          <Link to="/dashboard" className="inline-flex min-h-[44px] items-center text-[15px] font-[700] underline underline-offset-4" style={{ color: "#fff" }}>
            {t("flock.join.back", "Back to my birds")}
          </Link>
          <KyaHeading as="h1" size={30} className="mt-3 text-white">{t("flock.name.title", "What should members call you?")}</KyaHeading>
          <p className="m-0 mt-2 text-[15px] leading-[1.5]" style={{ color: K.paleGreen }}>
            {t("flock.name.line", "Choose your name before you go in. You can change it any time.")}
          </p>
        </div>
      </header>
      <main className={`relative mx-auto -mt-[26px] flex max-w-md flex-col gap-4 rounded-t-[26px] px-4 pb-[calc(env(safe-area-inset-bottom)+28px)] pt-5 ${FLOCK_DESK_PAGE}`} style={{ background: K.mist }}>
        <MemberNameField value={name} onChange={setTyped} touched={typed !== null} />
        {error && <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{t("flock.join.error", "We couldn't save that. Check your connection and try again.")}</p>}
        <button type="submit" disabled={saving || memberNameProblem(name) !== null} data-testid="member-name-save"
          className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full border-2 px-6 text-[16px] font-[700] active:scale-[0.99] disabled:opacity-50"
          style={{ background: K.sunflower, borderColor: K.forest, color: K.forest }}>
          {saving ? t("flock.setup.saving", "Saving…") : t("flock.join.next", "Continue")}
        </button>
      </main>
    </form>
  );
}
