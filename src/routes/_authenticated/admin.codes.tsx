import { useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { inviteLink, isGiftShaped } from "@/lib/entrance";
import { K, KyaBackRow, KyaBody, KyaField, KyaHeader, KyaHeading, KyaPage, KyaPrimaryButton, KyaSheet, KyaSwitch, KyaTitle } from "@/components/kya";
import { AdminOnly } from "@/components/flock/AdminOnly";
import { FLOCK_ENABLED_QUERY } from "@/lib/flock";
import { useIsAdmin } from "@/lib/flockData";
import { cleanRescueCode as cleanCode, parseUseLimit, rescueErrorKind as errorKind } from "@/lib/flockRescue";
import { lastDayLabel, saveBetaCode, spotsLeft, useBetaCodes, useBetaCodeUses, type BetaCode } from "@/lib/flockBeta";

// Beta invite codes, for admins (Brittany, Jan 1, 2027): make one, set how many
// people and the last day, pause it, and see who used it. A code can't be
// deleted or respelled, because people may already have it. Looks like
// /admin/rescues. Behind the Flock gate, then admins only (the database refuses
// everyone else, whatever this page shows).
export const Route = createFileRoute("/_authenticated/admin/codes")({
  head: () => ({ meta: [{ title: "Invite codes — Kya & Co." }, { name: "robots", content: "noindex,nofollow" }] }),
  beforeLoad: async ({ context }) => {
    const enabled = await context.queryClient.fetchQuery(FLOCK_ENABLED_QUERY).catch(() => false);
    if (!enabled) throw redirect({ to: "/dashboard", replace: true });
  },
  component: () => <AdminOnly><AdminCodes /></AdminOnly>,
});

type Draft = { id: string | null; code: string; limit: string; lastDay: string; paused: boolean };

function AdminCodes() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: isAdmin } = useIsAdmin();
  const { data: codes, isLoading, isError } = useBetaCodes(isAdmin === true);
  const [draft, setDraft] = useState<Draft | null>(null);
  return (
    <KyaPage>
      <KyaHeader>
        <KyaBackRow label={t("headers.back", "Back")} onBack={() => void navigate({ to: "/flock/you" })} />
        <KyaTitle title={t("flock.codesAdmin.title", "Invite codes")} line={t("flock.codesAdmin.line", "Admin · a code makes someone's first 12 months free")} />
      </KyaHeader>
      <KyaBody>
        <div className="flex flex-col gap-3">
          {isLoading
            ? <div className="grid min-h-[120px] place-items-center" role="status" aria-label={t("flock.join.loading", "Loading")}><Loader2 className="size-7 animate-spin" style={{ color: K.moss }} /></div>
            : isError ? <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{t("flock.codesAdmin.loadError", "We couldn't load the codes. Try again.")}</p>
            : (codes ?? []).length === 0
              ? <div className="rounded-[18px] bg-white p-5 text-[15px] leading-[1.55]" style={{ color: K.ink }} data-testid="codes-empty">{t("flock.codesAdmin.empty", "No invite codes yet.")}</div>
              : (codes ?? []).map((c) => (
                <CodeCard key={c.code_id} c={c} onEdit={() => setDraft({ id: c.code_id, code: c.code, limit: c.use_limit === null ? "" : String(c.use_limit), lastDay: c.last_day ?? "", paused: c.paused })} />
              ))}
          <button type="button" onClick={() => setDraft({ id: null, code: "", limit: "", lastDay: "", paused: false })} data-testid="code-add"
            className="mt-1 inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-full border-[1.5px] bg-white px-5 text-[15px] font-[700]"
            style={{ borderColor: K.forest, color: K.forest }}>
            <Plus className="size-4" aria-hidden="true" />{t("flock.codesAdmin.add", "Add an invite code")}
          </button>
        </div>
      </KyaBody>
      {draft && <CodeSheet draft={draft} onClose={() => setDraft(null)} />}
    </KyaPage>
  );
}

function CodeCard({ c, onEdit }: { c: BetaCode; onEdit: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const left = spotsLeft(c);
  const tag = c.ended ? t("flock.codesAdmin.ended", "Ended") : c.paused ? t("flock.codesAdmin.paused", "Paused") : left === 0 ? t("flock.codesAdmin.full", "Full") : null;
  const link = "inline-flex min-h-[44px] items-center text-[14px] font-[700]";
  return (
    <section className="flex flex-col gap-2 rounded-[18px] bg-white px-4 py-4" style={{ color: K.forest }} data-testid="code-card" data-code={c.code}>
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 break-words text-[16px] font-[700] tracking-[0.04em]">{c.code}</span>
        {tag && <span className="rounded-full px-2.5 py-1 text-[12px] font-[700]" style={{ background: K.amberBg, color: K.amberText }}>{tag}</span>}
      </div>
      <p className="m-0 text-[15px] leading-[1.5]" data-testid="code-spots" style={{ color: K.ink }}>
        {c.use_limit === null
          ? t("flock.codesAdmin.usedNoLimit", "{{used}} used · no limit", { used: c.used })
          : t("flock.codesAdmin.usedOf", "{{used}} of {{limit}} used · {{left}} left", { used: c.used, limit: c.use_limit, left })}
      </p>
      <p className="m-0 text-[13.5px] leading-[1.45]" style={{ color: K.quiet }}>
        {c.last_day ? t("flock.codesAdmin.until", "Works through {{date}}, 11:59 pm Eastern", { date: lastDayLabel(c.last_day) }) : t("flock.codesAdmin.noLastDay", "No last day")}
      </p>
      <div className="flex gap-5">
        <button type="button" onClick={onEdit} className={link} style={{ color: K.moss }} data-testid="code-edit">{t("flock.rescueAdmin.edit", "Edit")}</button>
        <CopyLink code={c.code} className={link} />
        {c.used > 0 && <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={link} style={{ color: K.moss }} data-testid="code-people">{open ? t("flock.codesAdmin.hide", "Hide people") : t("flock.codesAdmin.show", "See who used it")}</button>}
      </div>
      {open && <People codeId={c.code_id} />}
    </section>
  );
}

/** The link to send: the invite page with the code after the #. */
function CopyLink({ code, className }: { code: string; className: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(inviteLink(code)); setCopied(true); } catch { window.prompt(t("flock.codesAdmin.copyByHand", "Copy this link"), inviteLink(code)); }
  };
  return <button type="button" onClick={() => void copy()} className={className} style={{ color: K.moss }} data-testid="code-link">{copied ? t("flock.codesAdmin.copied", "Link copied") : t("flock.codesAdmin.copyLink", "Copy invite link")}</button>;
}

function People({ codeId }: { codeId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, isError } = useBetaCodeUses(codeId);
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
  if (isLoading) return <p role="status" className="m-0 text-[14px]">{t("flock.join.loading", "Loading")}</p>;
  if (isError) return <p role="alert" className="m-0 text-[14px]" style={{ color: K.red }}>{t("flock.codesAdmin.peopleError", "We couldn't load the list. Try again.")}</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-3 border-t p-0 pt-3" style={{ borderColor: K.line }} data-testid="code-uses">
      {(data ?? []).map((u) => (
        <li key={u.use_id} className="flex flex-col gap-0.5">
          <span className="break-words text-[15px] font-[700]">{u.deleted ? t("flock.codesAdmin.deleted", "Deleted account") : u.account_name ?? u.account_email}</span>
          <span className="break-words text-[13px] leading-[1.45]" style={{ color: K.quiet }}>
            {[
              u.account_name ? u.account_email : null,
              u.added_to === "trial" ? t("flock.codesAdmin.addedOn", "Added to their trial {{date}}", { date: day(u.used_at) }) : t("flock.codesAdmin.joinedOn", "Joined {{date}}", { date: day(u.used_at) }),
              u.free_until ? t("flock.codesAdmin.freeUntil", "free until {{date}}", { date: day(u.free_until) }) : null,
              u.founder ? t("flock.codesAdmin.founder", "founder") : null,
            ].filter(Boolean).join(" · ")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CodeSheet({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [d, setD] = useState(draft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const limit = parseUseLimit(d.limit);
    const code = cleanCode(d.code);
    if (isGiftShaped(code)) { setError(t("flock.codesAdmin.giftShaped", "That looks like a gift code. Choose one that doesn't start with KYA.")); return; }
    if (code.length < 4 || code.length > 30) { setError(t("flock.rescueAdmin.needCode", "Codes are 4 to 30 letters or numbers.")); return; }
    if (limit === "bad") { setError(t("flock.rescueAdmin.needLimit", "Leave the limit blank, or use a whole number.")); return; }
    setSaving(true); setError(null);
    try {
      await saveBetaCode({ id: d.id, code, useLimit: limit, lastDay: d.lastDay || null, paused: d.paused });
      await qc.invalidateQueries({ queryKey: ["flock", "beta"] });
      onClose();
    } catch (e) {
      setError(errorKind(e) === "code_taken" ? t("flock.codesAdmin.taken", "There's already a code with that name.") : t("flock.review.error", "That didn't save. Try again."));
      setSaving(false);
    }
  };
  return (
    <KyaSheet onClose={onClose} closeLabel={t("flock.region.close", "Close")}
      title={<KyaHeading size={23}>{d.id ? t("flock.codesAdmin.editTitle", "Edit invite code") : t("flock.codesAdmin.add", "Add an invite code")}</KyaHeading>}>
      <div className="flex flex-col gap-4" data-testid="code-sheet">
        <KyaField id="code-code" label={t("flock.rescueAdmin.code", "Code")} value={d.code} maxLength={40} disabled={!!d.id}
          onChange={(e) => setD({ ...d, code: e.target.value.toUpperCase() })} data-testid="code-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="font-[700] tracking-[0.06em]"
          hint={d.id ? t("flock.codesAdmin.fixed", "A code can't be respelled once it's made.") : t("flock.codesAdmin.codeHint", "Letters and numbers only. You can't respell it later.")} />
        <KyaField id="code-limit" label={t("flock.codesAdmin.limit", "How many people (optional)")} value={d.limit} inputMode="numeric"
          onChange={(e) => setD({ ...d, limit: e.target.value })} data-testid="code-limit" autoComplete="off"
          hint={t("flock.codesAdmin.limitHint", "Leave blank for no limit. Someone counts once they've joined, not when they open the link.")} />
        <KyaField id="code-last" type="date" label={t("flock.codesAdmin.lastDay", "Last day (optional)")} value={d.lastDay}
          onChange={(e) => setD({ ...d, lastDay: e.target.value })} data-testid="code-last"
          hint={t("flock.codesAdmin.lastDayHint", "It works through 11:59 pm Eastern that day. Anyone who joins by then still gets their full 12 months.")} />
        <div className="flex min-h-[56px] items-center justify-between gap-3 rounded-[16px] bg-white px-4 py-2" data-testid="code-pause">
          <span className="text-[15.5px] font-[700]" style={{ color: K.forest }}>{t("flock.rescueAdmin.pause", "Pause this code")}</span>
          <KyaSwitch checked={d.paused} onChange={(paused) => setD({ ...d, paused })} disabled={saving} label={t("flock.rescueAdmin.pause", "Pause this code")} />
        </div>
        {error && <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{error}</p>}
        <KyaPrimaryButton onClick={() => void save()} disabled={saving}>{saving ? t("flock.rescueAdmin.saving", "Saving…") : d.id ? t("flock.rescueAdmin.save", "Save changes") : t("flock.codesAdmin.create", "Add code")}</KyaPrimaryButton>
      </div>
    </KyaSheet>
  );
}
