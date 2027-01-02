import { useId, useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Camera, Check, Feather, Lock, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { K, KyaHeading, KyaSheet, SERIF } from "@/components/kya";
import { DeskTask } from "@/components/flock/DeskTask";
import { FlockAvatar } from "@/components/flock/FlockPeople";
import { spaceShortLine } from "@/components/flock/SpacesSheet";
import { postSpaceLabel, VetNudgeCard } from "@/components/flock/PostParts";
import { AvatarError } from "@/lib/flockAvatar";
import { useAvatarUrls, useMyProfile, useOwnBirdPhotoUrls, useOwnBirds, useRegions, useShownChoices, type OwnBird } from "@/lib/flockData";
import { createPost, discardPostPhotos, editPost, uploadPostPhoto, useInvalidatePosts, useVetSigns, type FlockPost } from "@/lib/flockPostData";
import { createPodPost, podKeys } from "@/lib/flockPods";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { vetNudgeTier, MAX_BODY, MAX_PHOTOS, MAX_TITLE, POST_SPACES, rateLimitKind, type PostRowSpace, type PostSpace, type RateKind, type VetTier } from "@/lib/flockPosts";
import { challengeError, createChallengeEntry, useInvalidateChallenges, type Challenge, type ChallengePrompt } from "@/lib/flockChallenges";
import { useFormInProgress } from "@/lib/formsInProgress";
import { offersSaveToMoments } from "@/lib/flockPostMoments";
import { saveFlockPostToMoments } from "@/lib/flockPostMoments.functions";
import { localDateISO } from "@/lib/localDay";
import { noteServerFnError } from "@/lib/saveErrors";
import { BirdAvatar } from "@/components/BirdAvatar";

export function rateMessage(t: TFunction, kind: RateKind): string {
  switch (kind) {
    case "posts": return t("flock.posts.rate.posts", "You've shared a lot this hour. Take a breather and post again a little later.");
    case "comments": return t("flock.posts.rate.comments", "You've commented a lot this hour. Try again a little later.");
    case "photos": return t("flock.posts.rate.photos", "That's the most photos for this hour. Post without them, or try again a little later.");
  }
}

type Photo = { key: string; preview: string; path: string | null; failed?: boolean };

/** Write a new post (Batch 3, screen 1; redesigned in backlog CR7, mockups
 *  Final-04-Post and Final-05-PostFilled), or edit your own (title and text).
 *  With `pod`, a check-in for a buddy pod: no "Post to" choice, and it posts
 *  only to that pod. With `challenge`, it writes a challenge entry instead
 *  (1.10): no space or title, the prompt it answers on top. A new post with
 *  one of your birds attached can also be saved to that bird's moments
 *  (backlog CR8, src/lib/flockPostMoments.ts). */
export function PostComposer({ initialSpace, editing, pod, challenge, onDone }: {
  initialSpace?: PostSpace;
  editing?: FlockPost;
  pod?: { id: string; prompt: string };
  challenge?: { challenge: Challenge; prompt: ChallengePrompt | null };
  onDone: (result: { space: PostRowSpace; postId: string; finished?: boolean }) => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const invalidate = useInvalidatePosts();
  const qc = useQueryClient();
  const invalidateChallenges = useInvalidateChallenges();
  const { data: me } = useMyProfile();
  const { data: avatars } = useAvatarUrls([me?.photo_path]);
  const { data: ownBirds } = useOwnBirds();
  const { data: shownChoices } = useShownChoices();
  const { data: signs } = useVetSigns();
  const shownBirds = (ownBirds ?? []).filter((b) => shownChoices?.get(b.id));
  const { data: birdPhotos } = useOwnBirdPhotoUrls(shownBirds, 120);
  const hasChapter = !!me?.region_slug && me.region_slug !== "other";
  const chapterName = useChapterName(me?.region_slug);
  const spaces = POST_SPACES.filter((s) => s !== "chapter" || hasChapter);

  const [space, setSpace] = useState<PostSpace>(editing && editing.space !== "challenge" ? editing.space : (initialSpace && spaces.includes(initialSpace) ? initialSpace : "learn"));
  const [title, setTitle] = useState(editing?.title ?? "");
  const [body, setBody] = useState(editing?.body ?? "");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [bird, setBirdState] = useState<OwnBird | null>(null);
  // "Save to [bird]'s moments too": on by default, and on again for each bird picked.
  const [saveToMoments, setSaveToMoments] = useState(true);
  const setBird = (b: OwnBird | null) => { setBirdState(b); setSaveToMoments(true); };
  const [pickingBird, setPickingBird] = useState(false);
  const [nudge, setNudge] = useState<VetTier | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const dirty = !!(body.trim() || title.trim() || photos.length);
  useFormInProgress(dirty && !busy);

  const offerMoments = offersSaveToMoments({
    editing: !!editing, pod: !!pod, challenge: !!challenge, birdId: bird?.id ?? null, ownedBirdIds: (ownBirds ?? []).map((b) => b.id),
  });

  const uploading = photos.some((p) => !p.path && !p.failed);
  const canPost = body.trim().length > 0 && !busy && !uploading;

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    const room = MAX_PHOTOS - photos.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (files.length > room) setError(t("flock.posts.photoMax", "Up to four photos in a post."));
    for (const f of list) {
      const key = crypto.randomUUID();
      setPhotos((ps) => [...ps, { key, preview: URL.createObjectURL(f), path: null }]);
      try {
        const path = await uploadPostPhoto(f);
        setPhotos((ps) => ps.map((p) => (p.key === key ? { ...p, path } : p)));
      } catch (e) {
        setPhotos((ps) => ps.filter((p) => p.key !== key));
        setError(e instanceof AvatarError ? e.message : t("flock.posts.photoError", "We couldn't add that photo. Try again."));
      }
    }
  };

  const removePhoto = (key: string) => {
    const p = photos.find((x) => x.key === key);
    setPhotos((ps) => ps.filter((x) => x.key !== key));
    if (p?.path) void discardPostPhotos([p.path]);
  };

  const submit = async (vetNudged: boolean) => {
    setError(null);
    const tier = vetNudged ? null : vetNudgeTier(`${title}\n${body}`, signs ?? []);
    if (tier) { setNudge(tier); return; }
    setBusy(true);
    try {
      if (editing) {
        await editPost(editing.post_id, title, body);
        await invalidate();
        onDone({ space: editing.space, postId: editing.post_id });
      } else if (pod) {
        const r = await createPodPost({ podId: pod.id, title, body, photoPaths: photos.flatMap((p) => (p.path ? [p.path] : [])), birdId: bird?.id ?? null, vetNudged });
        await Promise.all([invalidate(), qc.invalidateQueries({ queryKey: podKeys.all })]);
        onDone({ space: "pod", postId: r.post_id });
      } else if (challenge) {
        const r = await createChallengeEntry({
          challenge: challenge.challenge, prompt: challenge.prompt?.position ?? null, body,
          photoPaths: photos.flatMap((p) => (p.path ? [p.path] : [])), birdId: bird?.id ?? null, vetNudged,
        });
        await invalidateChallenges();
        onDone({ space: "challenge", postId: r.postId, finished: r.finished });
      } else {
        const r = await createPost({ space, title, body, photoPaths: photos.flatMap((p) => (p.path ? [p.path] : [])), birdId: bird?.id ?? null, vetNudged });
        if (offerMoments && saveToMoments && bird) {
          // The post is up whatever happens here (spec §6, "Saving to moments").
          try {
            await saveFlockPostToMoments({ data: { postId: r.post_id, day: localDateISO() } });
          } catch (e) {
            noteServerFnError(e, "flock_post_moment");
            toast.error(t("flock.posts.momentSaveError", "Your post is up. We couldn't save it to {{bird}}'s moments.", { bird: bird.name }));
          }
        }
        await invalidate();
        onDone({ space, postId: r.post_id });
      }
    } catch (e) {
      const k = rateLimitKind(e);
      const c = challengeError(e);
      setError(k ? rateMessage(t, k)
        : c === "challenge_closed" ? t("flock.challenges.closedError", "This challenge has closed, so it isn't taking new entries.")
        : c === "already_posted" ? t("flock.challenges.alreadyPosted", "You've already posted for this prompt.")
        : t("flock.posts.saveError", "We couldn't post that. Check your connection and try again."));
      setBusy(false);
    }
  };

  const cancel = () => {
    void discardPostPhotos(photos.flatMap((p) => (p.path ? [p.path] : [])));
    if (typeof window !== "undefined" && window.history.length > 1) router.history.back();
    else void router.navigate({ to: "/flock" });
  };

  // A new post in Start here: the hint says what an introduction can hold. It's
  // only the box's placeholder, so it's never posted; the box is tall enough
  // to show all of it on a small phone.
  const introducing = !editing && !pod && !challenge && space === "start";
  const tiles = POST_TILES.filter((s) => spaces.includes(s));

  return (
    <DeskTask onClose={cancel} labelledBy={titleId}>
    <div className="flex min-h-screen flex-col desk:min-h-0" style={{ background: K.mist, color: K.forest }} data-testid="composer">
      <header className="sticky top-0 z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 pb-3.5 pt-[max(16px,env(safe-area-inset-top))] text-white desk:pl-3 desk:pr-4 desk:pt-3.5" style={{ background: K.forest }}>
        <button type="button" onClick={cancel} className="min-h-[44px] justify-self-start px-2 text-[16px] font-[600]" data-testid="composer-cancel">{t("flock.posts.cancel", "Cancel")}</button>
        <KyaHeading as="h1" size={22} className="text-center text-white">
          <span id={titleId}>{editing ? t("flock.posts.editTitle", "Edit post") : challenge ? t("flock.challenges.entryTitle", "New entry") : t("flock.posts.newTitle", "New post")}</span>
        </KyaHeading>
        <button type="button" onClick={() => void submit(false)} disabled={!canPost} data-testid="composer-post"
          className="min-h-[42px] justify-self-end rounded-full px-5 text-[15px] font-[700] disabled:opacity-50" style={{ background: K.gold, color: K.forest }}>
          {busy ? t("flock.posts.posting", "Posting…") : editing ? t("flock.posts.save", "Save") : space === "good" ? t("flock.posts.sendForReview", "Send for review") : t("flock.posts.post", "Post")}
        </button>
      </header>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3.5 px-4 py-4 desk:px-5 desk:pb-5">
        {pod && !editing && (
          <p className="m-0 rounded-[14px] p-3 text-[15px] font-[700] leading-[1.4]" style={{ background: K.lime, color: K.forest }} data-testid="pod-prompt">{pod.prompt}</p>
        )}
        {challenge && (
          <div className="flex flex-col gap-1 rounded-[14px] p-3" style={{ background: K.lime }} data-testid="entry-for">
            <span className="text-[11.5px] font-[700] uppercase tracking-[0.06em]" style={{ color: K.moss }}>{challenge.challenge.title}</span>
            <span className="text-[15px] font-[700]">
              {challenge.prompt
                ? t("flock.challenges.entryPrompt", "{{n}}. {{prompt}}", { n: challenge.prompt.position, prompt: challenge.prompt.body })
                : t("flock.challenges.entryJourney", "How is {{journey}} going?", { journey: challenge.challenge.template_name ?? "" })}
            </span>
          </div>
        )}
        {!editing && !pod && !challenge && (
          <div className="flex flex-col gap-2">
            <span className="px-1 text-[12px] font-[700] uppercase tracking-[.08em]" style={{ color: "var(--teal-on-cream)" }} id="post-to">{t("flock.posts.postTo", "Post to")}</span>
            <div role="group" aria-labelledby="post-to" className="grid grid-cols-2 gap-2" data-testid="post-to">
              {tiles.map((s) => {
                const on = s === space;
                return (
                  <button key={s} type="button" aria-pressed={on} data-space={s} onClick={() => { setSpace(s); setNudge(null); }}
                    className="relative flex min-h-[66px] flex-col gap-[3px] rounded-[14px] px-3 py-2.5 text-left"
                    style={on ? { background: K.limeLight, border: `2px solid ${K.forest}` } : { background: "#fff", border: "1.5px solid var(--sage-100)" }}>
                    <span className="flex items-center gap-[7px] pr-5 text-[14px] font-[700]" data-tile-name>
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: TILE_DOTS[s] }} />
                      {postSpaceLabel(t, s, chapterName)}
                    </span>
                    <span className="pr-3.5 text-[12px] leading-[1.3]" style={{ color: K.quiet }}>{tileLine(t, s)}</span>
                    {on && (
                      <span aria-hidden="true" className="absolute right-2 top-2 grid size-[22px] place-items-center rounded-full" style={{ background: K.forest }}>
                        <Check className="size-3 text-white" strokeWidth={3.5} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {space === "good" && (
              <p className="m-0 px-1 text-[13.5px] leading-[1.45]" style={{ color: K.quiet }} data-testid="review-hint">
                {t("flock.posts.reviewHint", "We review Do good posts before they go live, usually within a day, so everything here is something members can trust.")}
              </p>
            )}
          </div>
        )}
        {editing && editing.space === "good" && editing.status === "live" && (
          <p className="m-0 px-1 text-[13.5px]" style={{ color: K.quiet }}>{t("flock.posts.editReviewHint", "Do good posts go back for a quick review after an edit.")}</p>
        )}
        <div className="flex flex-col gap-3 rounded-[20px] bg-white p-4" style={{ border: "1px solid var(--sage-100)" }} data-testid="writing-card">
          {me && (
            <div className="flex items-center gap-2.5" data-testid="composer-author">
              <FlockAvatar name={me.display_name || "?"} url={me.photo_path ? avatars?.get(me.photo_path) : null} size={36} />
              <span className="text-[15px] font-[700]">{me.display_name}</span>
            </div>
          )}
          {!challenge && (
            <>
              <label className="sr-only" htmlFor="post-title">{t("flock.posts.titleLabel", "Title (optional)")}</label>
              <input id="post-title" value={title} maxLength={MAX_TITLE} onChange={(e) => setTitle(e.target.value)}
                placeholder={t("flock.posts.titleLabel", "Title (optional)")} data-testid="post-title"
                className="min-h-[36px] w-full bg-transparent text-[22px] font-[700] outline-none placeholder:text-[#9aa69e]" style={{ fontFamily: SERIF }} />
            </>
          )}
          <label className="sr-only" htmlFor="post-body">{challenge ? t("flock.challenges.entryLabel", "Your entry") : t("flock.posts.bodyLabel", "Your post")}</label>
          <textarea id="post-body" value={body} maxLength={MAX_BODY} autoFocus onChange={(e) => { setBody(e.target.value); setNudge(null); }} rows={4}
            placeholder={challenge
              ? t("flock.challenges.entryPlaceholder", "A few sentences about how it went. Add a photo if you have one.")
              : introducing
                ? t("flock.posts.introPlaceholder", "New here? Tell us your name and roughly where you live, who your birds are and how they came to you, and what you're hoping to find in the Flock.")
                : t("flock.posts.bodyPlaceholder", "Ask a question, share what worked, or say hello.")} data-testid="post-body-input"
            className={`${introducing ? "min-h-[196px] min-[360px]:min-h-[150px]" : "min-h-[96px]"} w-full resize-none bg-transparent text-[16px] leading-[1.45] outline-none placeholder:text-[#8a958d]`} />
          {!editing && photos.length > 0 && (
            <div className="flex flex-wrap gap-2" data-testid="composer-photos">
              {photos.map((p) => (
                <div key={p.key} className="relative size-[84px] overflow-hidden rounded-[14px]" style={{ background: K.mist }}>
                  <img src={p.preview} alt="" className="absolute inset-0 size-full object-cover" style={{ opacity: p.path ? 1 : 0.5 }} />
                  <button type="button" onClick={() => removePhoto(p.key)} aria-label={t("flock.posts.removePhoto", "Remove photo")}
                    className="absolute right-0 top-0 grid size-9 place-items-center">
                    <span className="grid size-6 place-items-center rounded-full text-white" style={{ background: "rgba(15,30,24,.6)" }}><X className="size-3.5" aria-hidden="true" /></span>
                  </button>
                </div>
              ))}
            </div>
          )}
          {!editing && bird && (
            <div className="flex flex-col gap-2.5 rounded-[14px] p-3" style={{ background: K.mist, border: "1px solid var(--sage-100)" }} data-testid="attach-bird">
              <div className="flex items-center gap-2.5">
                <BirdAvatar name={bird.name} photo={birdPhotos[bird.id]} position={bird.photo_position} size={32} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate text-[15px]">{bird.name}</b>
                  <span className="text-[12.5px]" style={{ color: K.quiet }}>{t("flock.posts.birdNamePhoto", "name and photo only")}</span>
                </span>
                <button type="button" onClick={() => setBird(null)} className="min-h-[40px] px-1 text-[14px] font-[600]" style={{ color: K.moss }} data-testid="attach-bird-remove">
                  {t("flock.posts.removeBird", "Remove")}
                </button>
              </div>
              {offerMoments && (
                <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-[15px]" data-testid="save-to-moments">
                  <input type="checkbox" checked={saveToMoments} onChange={(e) => setSaveToMoments(e.target.checked)}
                    className="size-6 shrink-0" style={{ accentColor: K.forest }} data-testid="save-to-moments-input" />
                  {t("flock.posts.saveToMoments", "Save to {{bird}}'s moments too", { bird: bird.name })}
                </label>
              )}
            </div>
          )}
          {nudge && <VetNudgeCard tier={nudge} busy={busy} onPostAnyway={() => void submit(true)} />}
          {!editing && (
            <div className={`grid gap-2 border-t pt-3 ${shownBirds.length > 0 ? "grid-cols-2" : "grid-cols-1"}`} style={{ borderColor: "#eef2ec" }}>
              <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" data-testid="photo-input"
                onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={photos.length >= MAX_PHOTOS}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] text-[15px] font-[600] disabled:opacity-50" style={{ background: K.mist, color: K.forest }} data-testid="add-photos">
                <Camera className="size-[18px]" aria-hidden="true" />{t("flock.posts.addPhotos", "Add photos")}
              </button>
              {shownBirds.length > 0 && (
                <button type="button" onClick={() => setPickingBird(true)} data-testid="attach-bird-open"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] text-[15px] font-[600]" style={{ background: K.mist, color: K.forest }}>
                  <Feather className="size-[18px]" aria-hidden="true" />{t("flock.posts.attachBird", "Attach a bird")}
                </button>
              )}
            </div>
          )}
        </div>
        {!editing && (
          <p className="m-0 flex items-center gap-2 px-1 text-[13px]" style={{ color: K.quiet }}>
            <Lock className="size-[15px] shrink-0" aria-hidden="true" />
            <span data-testid="gps-note">{t("flock.posts.gpsNote", "Photos lose their location data when you post.")}</span>
          </p>
        )}
        {error && <p role="alert" className="m-0 px-1 text-[15px]" style={{ color: K.red }} data-testid="composer-error">{error}</p>}
      </div>
      {pickingBird && (
        <KyaSheet onClose={() => setPickingBird(false)} closeLabel={t("flock.region.close", "Close")}
          title={<KyaHeading size={23}>{t("flock.posts.attachBird", "Attach a bird")}</KyaHeading>}>
          <p className="m-0 mb-3 text-[14px]" style={{ color: K.quiet }}>{t("flock.posts.attachLine", "Members see your bird's name and photo. Nothing from the care plan.")}</p>
          <div className="flex flex-col gap-2">
            {shownBirds.map((b) => (
              <button key={b.id} type="button" data-bird={b.id} aria-pressed={bird?.id === b.id} onClick={() => { setBird(b); setPickingBird(false); }}
                className="flex min-h-[56px] items-center gap-3 rounded-[14px] px-3 text-left text-[16px] font-[700]"
                style={bird?.id === b.id ? { background: K.limeLight, border: `2px solid ${K.forest}` } : { background: K.mist }}>
                <BirdAvatar name={b.name} photo={birdPhotos[b.id]} position={b.photo_position} size={40} />{b.name}
              </button>
            ))}
            {bird && (
              <button type="button" onClick={() => { setBird(null); setPickingBird(false); }} className="min-h-[48px] text-[15px] font-[700]" style={{ color: K.red }}>
                {t("flock.posts.noBird", "Don't attach a bird")}
              </button>
            )}
          </div>
        </KyaSheet>
      )}
    </div>
    </DeskTask>
  );
}

/** The Post to tiles, in the mockup's order (Final-04-Post). */
type TileSpace = Exclude<PostSpace, "pod">;
const POST_TILES: TileSpace[] = ["learn", "start", "good", "chapter"];

/** Each tile's dot (spec, "Space dots"). */
const TILE_DOTS: Record<TileSpace, string> = { learn: K.gold, start: K.lime, good: K.teal, chapter: K.chapterDot };

function tileLine(t: TFunction, s: TileSpace): string {
  return s === "chapter" ? t("flock.posts.chapterTileLine", "Members near you") : spaceShortLine(t, s);
}

function useChapterName(slug: string | null | undefined): string | null {
  const { data } = useRegions();
  return data?.find((r) => r.slug === slug)?.name ?? null;
}
