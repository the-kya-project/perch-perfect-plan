import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Camera } from "lucide-react";
import i18next from "i18next";
import { getHouseholdAccount } from "@/lib/household.functions";
import { ShareNewBirdStep, type ShareCandidate } from "@/components/ShareNewBirdStep";
import { SetupFrame, SETUP_PILLS } from "@/components/setup/SetupFrame";
import { SetupPrimaryButton, Switch } from "@/components/setup/controls";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/integrations/supabase/currentUser";
import { toast } from "sonner";
import { PhotoCropper } from "@/components/PhotoCropper";
import { SpeciesPicker, AgePicker, BirdField, OptionalDate } from "@/components/BirdPickers";
import { compressImageToDataUrl, dataUrlBytes, MAX_UPLOAD_BYTES } from "@/lib/imageUpload";
import { persistBirdPhoto } from "@/lib/birdPhoto";
import { PARROT_SPECIES } from "@/lib/parrot-data";
import { track } from "@/lib/analytics";
import { z } from "zod";
import { friendlyError } from "@/lib/errorMessage";
import { BIRD_FEATURES } from "@/lib/onboardingPlan";
import { localDateISO } from "@/lib/localDay";
import { encodeSetupStep } from "@/lib/setupProgress";
import { useConfirm } from "@/components/ConfirmSheet";
import { isMissingColumn } from "@/lib/missingColumn";
import { useFormDraft } from "@/lib/drafts";
import { BIRD_PHOTO_FOCUS } from "@/lib/birdPhotoFocus";
import { useDuoMode } from "@/lib/duo";
import { NewBirdDuo } from "@/components/duo/flows/NewBirdDuo";

export const Route = createFileRoute("/_authenticated/birds/new")({
  head: () => ({ meta: [{ title: i18next.t("newBird.metaTitle", "Add a bird — Kya & Co.") }] }),
  // `?foster=true` arrives from Home's "Take in a bird" CTA → toggle starts ON.
  // `?next=weight` (or scan, plan, journal, access, vet-summary) arrives from an
  // onboarding email's "Add your bird" button: once the bird is saved, go to
  // that feature instead of the care-plan walkthrough. Anything else is ignored
  // rather than failing the page.
  validateSearch: z.object({
    foster: z.coerce.boolean().optional(),
    next: z.enum(BIRD_FEATURES).optional().catch(undefined),
  }),
  component: NewBird,
});

function NewBird() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { foster: fosterParam, next } = Route.useSearch();
  const { confirm, sheet: confirmSheet } = useConfirm();
  // iPhone Duo, sideways: form left, live preview right (NewBirdDuo). Same
  // state, draft and save; only the layout changes.
  const duo = useDuoMode() === "sideways";
  const [name, setName] = useState("");
  const [species, setSpecies] = useState("");
  const [age, setAge] = useState("");
  const [birthDate, setBirthDate] = useState<string>("");
  const [sex, setSex] = useState("");
  const [flight, setFlight] = useState("unknown");
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoPos, setPhotoPos] = useState<string>(BIRD_PHOTO_FOCUS);
  const [saving, setSaving] = useState(false);
  // Set once the bird is created — a retry must never insert a second bird,
  // even if the post-save navigation failed (see onAddBird).
  const createdIdRef = useRef<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  // Set once the bird is saved and there are people to share it with — freezes
  // the id AND the member list so a later refetch can't change the sheet.
  const [share, setShare] = useState<{ birdId: string; members: ShareCandidate[] } | null>(null);

  // Fetched on MOUNT, not after the bird is created — `scope` is derived from
  // the bird count at query time, so post-creation data would rate everyone
  // "scoped" (n of n+1 birds) and pre-check nobody. Shares /household's cache
  // key. Deliberately NOT awaited anywhere: if it hasn't landed by the time the
  // owner taps Add bird we skip the sheet and go straight to the care plan —
  // access can be granted later from Household, but a stalled network must
  // never hold the walkthrough hostage.
  const householdAccount = useServerFn(getHouseholdAccount);
  const { data: account } = useQuery({
    queryKey: ["household-account"],
    queryFn: () => householdAccount(),
  });
  const shareCandidates: ShareCandidate[] = ((account?.members ?? []) as ShareCandidate[]);
  const todayStr = localDateISO();
  const [isFoster, setIsFoster] = useState(!!fosterParam);
  const [intakeDate, setIntakeDate] = useState<string>(todayStr);

  // A local draft: with the iPhone Duo's side column the tabs are always a tap
  // away, so leaving mid-way and coming back puts every choice back (the photo
  // too). Cleared once the bird is added, and on Cancel.
  const hasInput = !!(name.trim() || species.trim() || age || birthDate || sex || photo || flight !== "unknown");
  type BirdDraft = { name: string; species: string; age: string; birthDate: string; sex: string; flight: string; photoPos: string; isFoster: boolean; intakeDate: string };
  const draft = useFormDraft<BirdDraft>({
    kind: "bird-new",
    birdId: "new",
    data: { name, species, age, birthDate, sex, flight, photoPos, isFoster, intakeDate },
    photo,
    empty: !hasInput,
    onRestore: ({ data: d, photo: p }) => {
      setName(d.name); setSpecies(d.species); setAge(d.age); setBirthDate(d.birthDate);
      setSex(d.sex); setFlight(d.flight); setPhotoPos(d.photoPos);
      setIsFoster(d.isFoster); setIntakeDate(d.intakeDate);
      if (p) setPhoto(p);
    },
  });

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoBusy(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (dataUrlBytes(dataUrl) > MAX_UPLOAD_BYTES) {
        toast.error(t("newBird.photoTooLarge", "That photo's a bit too large even after resizing. Try a different photo."));
        return;
      }
      setPhoto(dataUrl);
    } catch {
      toast.error(t("newBird.photoProcessError", "Couldn't process that photo. Try a different one."));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function createBird(targetStep: number): Promise<string | null> {
    if (!name.trim()) { toast.error(t("newBird.needName", "Give your bird a name.")); return null; }
    if (!species.trim()) { toast.error(t("newBird.needSpecies", "Choose a species.")); return null; }
    setSaving(true);
    const { data: u } = await getLocalUser();
    if (!u.user) { setSaving(false); return null; }
    // Upload the picked photo to Storage and store the path (not the inline
    // base64), so list queries stay small. Legacy/empty values pass through.
    // A photo that won't upload must not cost someone the whole form they just
    // filled in, so say what happened and add the bird without it — they can
    // set a photo from the bird's page whenever.
    let photoRef: string | null = null;
    try {
      photoRef = await persistBirdPhoto(u.user.id, photo);
    } catch (e) {
      console.error("[new bird] photo upload failed", e);
      toast.error(t("newBird.photoUploadFailed", "We couldn't upload that photo, so we added your bird without it. You can add one from the bird's page."));
    }
    const row: Record<string, unknown> = {
      owner_id: u.user.id,
      name,
      species: species || null,
      age: age || null,
      birth_date: birthDate || null,
      sex: sex || null,
      flight_status: flight,
      photo_url: photoRef,
      photo_position: photoRef ? photoPos : null,
      is_foster: isFoster,
      // Only a foster has an intake date. The field defaults to today and is
      // hidden for other birds, so saving it for them stamped every bird's
      // creation day as "Came to you".
      intake_date: isFoster ? intakeDate || null : null,
      // Shown on screen for a foster, so it's the owner's date (src/lib/intakeDate.ts).
      intake_date_source: isFoster && intakeDate ? "owner" : null,
      setup_complete: false,
      setup_step: encodeSetupStep(targetStep),
    };
    let { data: bird, error } = await supabase.from("birds").insert(row as any).select().single();
    if (isMissingColumn(error, "intake_date_source")) {
      delete row.intake_date_source;
      ({ data: bird, error } = await supabase.from("birds").insert(row as any).select().single());
    }
    if (error || !bird) {
      toast.error(friendlyError(error, t("newBird.createFailed", "Could not create bird.")));
      setSaving(false);
      return null;
    }
    // Create the related rows the guided setup writes into. Use upsert
    // (idempotent on bird_id) AND check the error: if the care_plan isn't
    // created, every wizard step silently no-ops and the owner loses all their
    // input. Don't proceed on failure — surface it instead of dropping them into
    // a broken setup.
    const { error: planErr } = await supabase
      .from("care_plans")
      .upsert({ bird_id: bird.id }, { onConflict: "bird_id" });
    if (planErr) {
      toast.error(t("newBird.carePlanSetupFailed", "Couldn't set up the care plan: {{reason}}", { reason: friendlyError(planErr, t("newBird.pleaseTryAgain", "please try again.")) }));
      setSaving(false);
      return null;
    }
    const { error: ecErr } = await supabase
      .from("emergency_contacts")
      .upsert({ bird_id: bird.id }, { onConflict: "bird_id" });
    if (ecErr) {
      toast.error(t("newBird.emergencySetupFailed", "Couldn't set up emergency info: {{reason}}", { reason: friendlyError(ecErr, t("newBird.pleaseTryAgain", "please try again.")) }));
      setSaving(false);
      return null;
    }
    // NOTE: `saving` stays true on success — the button must remain disabled
    // through the navigation that follows, or a slow/failed navigation window
    // lets a second tap create a DUPLICATE bird.
    // Mark Home's bird list stale so it shows this bird the moment the owner
    // lands there (setup finish / Save & exit), with no manual refresh.
    qc.invalidateQueries({ queryKey: ["birds"] });
    return bird.id;
  }

  // Continue saves the bird (Details is the first step of setup), then goes
  // straight into the care-plan wizard at Food — the obvious next step instead
  // of leaving the owner to find the CTA.
  // Skippable: the wizard's "Save & exit" drops onto the bird's record, which
  // keeps a "Set up <name>'s care plan" invite until setup is complete.
  //
  // Duplicate-proof: the created id is remembered, so if the tap saved the bird
  // but the navigation didn't land (e.g. a stale build's setup chunk 404ing
  // right after a deploy), a retry NEVER inserts again — it reuses the id and
  // just retries the navigation, hard-navigating as a last resort (a full page
  // load always lands on the fresh build).
  // The navigation half of onAddBird, reused by the share step's two exits.
  // `saving` deliberately stays true throughout (see createBird).
  async function goToSetup(id: string) {
    // Arrived from an email about one feature: land on it. The bird's page still
    // offers the care-plan walkthrough until setup is complete.
    const target = next ? `/birds/${id}/${next}` : `/birds/${id}/setup?step=1`;
    try {
      if (next) await navigate({ href: target });
      else await navigate({ to: "/birds/$birdId/setup", params: { birdId: id }, search: { step: 1 } });
    } catch (e) {
      console.error("[add-bird] navigation failed — hard-navigating", e);
      window.location.assign(target);
    }
  }

  async function onAddBird() {
    if (saving) return;
    let id = createdIdRef.current;
    if (!id) {
      id = await createBird(1);
      if (!id) return;
      createdIdRef.current = id;
      draft.clear();
      toast.success(t("newBird.added", "{{name}} added.", { name }));
      // "Other…" is typed in, so it goes as "other".
      track("bird_added", { species: PARROT_SPECIES.includes(species) ? species : "other", is_foster: isFoster, has_photo: !!photo });
      // Offer to share the new bird with people already in the household. Only
      // on the FIRST pass: a retry (navigation failed earlier) has already been
      // asked, so it goes straight to setup rather than re-prompting.
      //
      // `saving` stays true while the sheet is open, so the duplicate guard is
      // unchanged — a second tap hits `if (saving) return`, and even if it
      // didn't, createdIdRef.current is set so createBird is never called again.
      if (shareCandidates.length) { setShare({ birdId: id, members: shareCandidates }); return; }
    }
    await goToSetup(id);
  }

  // Cancel — nothing is created until Add bird, so just leave. Confirm first only
  // if they've started entering details, so a stray tap doesn't discard work.
  // If the bird WAS created (a prior tap saved it but navigation failed), leaving
  // is safe — never warn about discarding a bird that's already saved.
  async function onCancel() {
    if (createdIdRef.current) { navigate({ to: "/dashboard" }); return; }
    if (!hasInput || await confirm({
      title: t("newBird.discardConfirmTitle", "Discard this bird?"),
      body: t("newBird.discardConfirmBody", "You haven't saved it yet."),
      confirmLabel: t("newBird.discardConfirmAction", "Discard"),
      cancelLabel: t("newBird.discardConfirmKeep", "Keep editing"),
    })) {
      draft.clear();
      navigate({ to: "/dashboard" });
    }
  }

  const canAdd = !!name.trim() && !!species.trim();

  // Details · 2 of 2: the bird is already saved by this point. Not now and
  // Continue go on to Food; Back leaves for the bird's page (nothing to undo).
  if (share) {
    return (
      <ShareNewBirdStep
        birdName={name}
        birdId={share.birdId}
        members={share.members}
        onContinue={() => goToSetup(share.birdId)}
        onBack={() => navigate({ to: "/birds/$birdId", params: { birdId: share.birdId } })}
      />
    );
  }

  const title = fosterParam ? t("newBird.headlineFosterNoPeriod", "Take in a bird") : t("newBird.headlineNoPeriod", "Add a bird");
  const intro = t("newBird.body", "Start with the basics. The full care plan comes next.");
  const continueLabel = saving ? t("newBird.adding", "Adding…") : t("newBird.continue", "Continue");
  const form = (
    <>
      <section className={`rounded-[18px] ${duo ? "bg-white" : "bg-[#f1f5f0]"} p-4 space-y-3`}>
        <div className="flex items-start gap-3">
          {photo ? (
            <PhotoCropper src={photo} position={photoPos} onChange={setPhotoPos} size={duo ? 128 : 120} />
          ) : (
            // Empty photo tile: tapping it opens the picker, same as the button.
            <label className={`flex ${duo ? "size-32" : "size-[120px]"} shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#d5dfd5] bg-[#f1f5f0] text-center text-[13.5px] font-[700] text-[#1a3d2e] ${photoBusy ? "cursor-default opacity-60" : "cursor-pointer"}`}>
              <Camera className="size-6" aria-hidden="true" />
              {t("newBird.addAPhoto", "Add a photo")}
              <input type="file" accept="image/*,.heic,.heif" disabled={photoBusy} className="hidden" onChange={onPhoto} />
            </label>
          )}
          {/* On the Duo the empty tile is the only way in; the button shows once there's a photo to change. */}
          {(!duo || photo) && <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-1">
            <label className={`inline-flex min-h-[44px] items-center rounded-full border-2 border-[#1a3d2e] bg-white px-4 text-[15px] font-[700] text-[#1a3d2e] ${photoBusy ? "cursor-default opacity-60" : "cursor-pointer"}`}>
              {photoBusy ? t("birdSetup.processing", "Processing…") : photo ? t("birdSetup.changePhoto", "Change photo") : t("birdSetup.addPhoto", "Add photo")}
              <input type="file" accept="image/*,.heic,.heif" disabled={photoBusy} className="hidden" onChange={onPhoto} />
            </label>
            {photo && (
              <button type="button" onClick={() => { setPhoto(null); setPhotoPos(BIRD_PHOTO_FOCUS); }} className="min-h-[44px] text-[15px] font-[700] text-[#a32d2d]">{t("newBird.remove", "Remove")}</button>
            )}
          </div>}
        </div>
        <BirdField label={t("birdSetup.name", "Name")} required><input className="kya-input" value={name} onChange={(e) => setName(e.target.value)} /></BirdField>
        <SpeciesPicker required value={species} onChange={setSpecies} />
        <AgePicker
          age={age}
          birthDate={birthDate}
          onChange={(next) => { setAge(next.age); setBirthDate(next.birthDate ?? ""); }}
        />
        {/* One column on phones, so "Partially clipped" isn't cut off. */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <BirdField label={t("birdSetup.sex", "Sex")}>
            <select className="kya-input" value={sex} onChange={(e) => setSex(e.target.value)}>
              <option value="">{t("birdSetup.unknown", "Unknown")}</option><option value="Male">{t("birdSetup.male", "Male")}</option><option value="Female">{t("birdSetup.female", "Female")}</option>
            </select>
          </BirdField>
          <BirdField label={t("birdSetup.flight", "Flight")}>
            <select className="kya-input" value={flight} onChange={(e) => setFlight(e.target.value)}>
              <option value="unknown">{t("birdSetup.unknown", "Unknown")}</option>
              <option value="fully_flighted">{t("birdSetup.fullyFlighted", "Fully flighted")}</option>
              <option value="clipped">{t("birdSetup.clipped", "Clipped")}</option>
              <option value="partially_clipped">{t("birdSetup.partiallyClipped", "Partially clipped")}</option>
            </select>
          </BirdField>
        </div>
      </section>

      {/* Foster status — a meta-question about your relationship with the bird,
          not basic info, so it sits last after all the actual bird details. */}
      <section className={`rounded-[18px] ${duo ? "bg-white" : "bg-[#f1f5f0]"} p-4`}>
        <Switch checked={isFoster} onChange={setIsFoster}>
          <span className="block">{t("newBird.isFoster", "This is a foster")}</span>
          <span className="mt-0.5 block text-[13.5px] font-[400] leading-[1.45] text-[#5f5e5a]">
            {t("newBird.isFosterBody", "You're caring for them while they find a permanent home. You'll be able to hand off their record to the adopter.")}
          </span>
        </Switch>
        {isFoster && (
          <div className="mt-3 space-y-3 border-t border-[#e3ebe2] pt-3">
            <BirdField label={t("newBird.cameToYou", "Came to you")}>
              <OptionalDate value={intakeDate} max={todayStr} addLabel={t("birdPickers.addDate", "Add date")} onChange={(v) => setIntakeDate(v)} />
            </BirdField>
            <div className="rounded-xl bg-white p-3">
              <p className="m-0 text-[14px] leading-[1.5] text-[#3d4f45]">
                {t("newBird.fosterReassure", "It's okay if you don't know much yet — add what you know now, fill the rest in as you learn.")}
              </p>
            </div>
          </div>
        )}
      </section>
    </>
  );

  if (duo) {
    return (
      <>
        <NewBirdDuo
          stepLabel={t("setupShell.stepOf", "Step {{step}} of {{total}}", { step: 1, total: SETUP_PILLS.length })}
          title={title}
          intro={intro}
          form={form}
          preview={{ name, species, age, birthDate, sex, flight, photo, photoPos, isFoster, intakeDate }}
          continueLabel={continueLabel}
          canContinue={!saving && canAdd}
          onContinue={onAddBird}
          onClose={() => void onCancel()}
        />
        {confirmSheet}
      </>
    );
  }

  return (
    <SetupFrame
      birdName={name}
      current="details"
      // "Who else helps?" follows when there's a household to share with.
      page={shareCandidates.length ? [1, 2] : undefined}
      title={title}
      intro={intro}
      onBack={() => void onCancel()}
      footer={
        <SetupPrimaryButton disabled={saving || !canAdd} onClick={onAddBird}>
          {continueLabel}
        </SetupPrimaryButton>
      }
    >
      {form}
      {confirmSheet}
    </SetupFrame>
  );
}
