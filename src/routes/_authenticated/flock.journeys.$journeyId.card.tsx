import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { K, KyaCard, KyaSwitch } from "@/components/kya";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { useMyProfile, useOwnBirdPhotoUrls, type FlockPhotoSrc } from "@/lib/flockData";
import { useJourney, useJourneyBirds, useJourneyUpdates, useJourneyView, useJourneyViewUpdates } from "@/lib/journeyData";
import { getJourneyCardPhotos } from "@/lib/journeyMedia.functions";
import { getShareCardMedia, getShareCardStill } from "@/lib/shareCardMedia.functions";
import { pickStartingItem, type ShareCardItem } from "@/lib/shareCardMedia";
import { ShareCardImageRow, ShareCardImageSheet } from "@/components/flock/ShareCardImagePicker";
import { stillFromVideoFile, type CardPicture } from "@/lib/shareCardPicture";
import { ShareCardFraming } from "@/components/flock/ShareCardFraming";
import { ShareCardVideoControls, ShareCardVideoStatus } from "@/components/flock/ShareCardVideo";
import { useCardVideo } from "@/lib/useCardVideo";
import { clipWindow, clockTime } from "@/lib/cardVideo";
import { ShareCardWords } from "@/components/flock/ShareCardWords";
import { cardTitle } from "@/lib/cardWords";
import { DEFAULT_FRAMING, isDefaultFraming, type Framing } from "@/lib/cardFraming";
import { possessive, skillInSentence } from "@/lib/journeys";
import { CARD_SIZES, canMakeJourneyCard, cardFileName, renderJourneyCard, type CardKind, type CardSize, type CardText } from "@/lib/journeyCard";
import { toast } from "sonner";
import { nativePlatform } from "@/lib/nativeApp";
import { saveFile, saveRoute, saveUnavailableHere, shareFile, type SaveOutcome, type SaveRoute, type ShareableFile } from "@/lib/shareFile";

// Share card (backlog 1.7, SpecShareCards screens 2 and 3): a preview of the
// card in post (1080×1350) or story (1080×1920) size, the bird's name on by
// default, the member's name off unless they add it, then Save to Photos
// (the share sheet with only the image on iOS, so Save Image shows; a
// download elsewhere; straight to Photos once a native build can) and Share
// (the share sheet, or a download where the browser can't share files). The
// save and share code (src/lib/shareFile.ts) takes any file, so a video card
// can use it later. Made only by
// the bird's household: a milestone or a finish is read through the
// household-only journeys table, and day one vs. now's stills come from
// getJourneyCardPhotos, which checks is_mine.
type CardSearch = { kind: CardKind; u?: string; a?: string; b?: string };

export const Route = createFileRoute("/_authenticated/flock/journeys/$journeyId/card")({
  validateSearch: (s: Record<string, unknown>): CardSearch => ({
    kind: s.kind === "finished" || s.kind === "compare" ? s.kind : "moment",
    u: typeof s.u === "string" ? s.u : undefined,
    a: typeof s.a === "string" ? s.a : undefined,
    b: typeof s.b === "string" ? s.b : undefined,
  }),
  component: ShareCard,
});

const photoUrl = (src: FlockPhotoSrc): string | null => (typeof src === "string" ? src : src?.url ?? null);

function ShareCard() {
  const { t, i18n } = useTranslation();
  const { journeyId } = Route.useParams();
  const { kind, u, a, b } = Route.useSearch();
  const compare = kind === "compare";
  const { data: journey, isFetched: journeyFetched } = useJourney(compare ? "" : journeyId);
  const { data: ownUpdates, isFetched: ownUpdatesFetched } = useJourneyUpdates(kind === "moment" ? journeyId : "");
  const { data: birds } = useJourneyBirds();
  const { data: view, isFetched: viewFetched } = useJourneyView(compare ? journeyId : "");
  const { data: updates } = useJourneyViewUpdates(compare ? journeyId : "");
  const { data: profile } = useMyProfile();
  const birdId = compare ? view?.bird_id : journey?.bird_id;
  const bird = birds?.find((x) => x.id === birdId);
  const { data: birdPhotos } = useOwnBirdPhotoUrls(bird && !compare ? [bird] : undefined, 1080);
  const pair = [a, b].filter((x): x is string => !!x);
  const { data: stills } = useQuery({
    queryKey: ["flock", "journeys", "card-photos", journeyId, pair.join(",")],
    enabled: compare && !!view?.is_mine && pair.length === 2,
    staleTime: 5 * 60_000,
    queryFn: () => getJourneyCardPhotos({ data: { cardJourneyId: journeyId, updateIds: pair } }),
  });

  // The card's picture (share card customization, PR 1): the bird's photos and
  // clips, read as the caller; the card starts with the big moment's own clip,
  // else the newest item, else (nothing found, or the list failed) the profile
  // photo as before. Day one vs. now keeps its two stills.
  const pickable = !compare && !!birdId;
  const { data: media, isFetched: mediaFetched, isLoading: mediaLoading } = useQuery({
    queryKey: ["flock", "journeys", "card-media", birdId],
    enabled: pickable,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: () => getShareCardMedia({ data: { shareCardBirdId: birdId! } }),
  });
  const [picture, setPicture] = useState<CardPicture | null>(null);
  // Framing (PR 2): one per size, back to the default whenever the picture changes.
  const [framings, setFramings] = useState<Record<CardSize, Framing>>({ post: DEFAULT_FRAMING, story: DEFAULT_FRAMING });
  const [framingOpen, setFramingOpen] = useState(false);
  const pictureId = picture ? (picture.from === "record" ? picture.item.key : picture.url) : null;
  useEffect(() => { setFramings({ post: DEFAULT_FRAMING, story: DEFAULT_FRAMING }); }, [pictureId]);
  const [picking, setPicking] = useState(false);
  const [rollFailed, setRollFailed] = useState(false);
  useEffect(() => {
    if (picture || !media) return;
    const start = pickStartingItem(media, { kind, momentUpdateId: u });
    if (start) setPicture({ from: "record", item: start });
  }, [media, picture, kind, u]);
  const recordKey = picture?.from === "record" ? picture.item.key : null;
  const { data: still, isFetched: stillFetched } = useQuery({
    queryKey: ["flock", "journeys", "card-still", birdId, recordKey],
    enabled: !!recordKey && !!birdId,
    staleTime: 50 * 60_000,
    retry: false,
    queryFn: () => getShareCardStill({ data: { shareCardBirdId: birdId!, shareCardItem: recordKey! } }),
  });
  // Settled: the list came back (or failed), and the chosen item's picture is in.
  const pictureUrl = picture?.from === "roll" ? picture.url : (still?.url ?? null);
  const pictureSettled = !pickable || (mediaFetched && (!media?.length || (!!picture && (picture.from === "roll" || stillFetched))));
  const pickRecord = (item: ShareCardItem) => { setPicking(false); setRollFailed(false); setPicture({ from: "record", item }); };
  const pickFile = async (file: File) => {
    setPicking(false);
    setRollFailed(false);
    try {
      const clip = file.type.startsWith("video/");
      const url = clip ? await stillFromVideoFile(file) : URL.createObjectURL(file);
      setPicture((old) => { if (old?.from === "roll" && old.url.startsWith("blob:")) URL.revokeObjectURL(old.url); return { from: "roll", kind: clip ? "clip" : "photo", url, file }; });
    } catch {
      setRollFailed(true);
    }
  };

  const [size, setSize] = useState<CardSize>(compare ? "story" : "post");
  const [showBird, setShowBird] = useState(true);
  const [showMe, setShowMe] = useState(false);
  // The card's own title (PR 4): null until the member types; never saved.
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  // The card is redrawn once typing pauses, not on every key.
  const [drawnTitle, setDrawnTitle] = useState<string | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setDrawnTitle(customTitle), customTitle === null ? 0 : 300);
    return () => clearTimeout(id);
  }, [customTitle]);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Read after mount: it looks at the browser, and the first render must match the server's.
  const [route, setRoute] = useState<SaveRoute | null>(null);
  // Today's iOS app (before 1.3.0) can't offer Save Image, so it gets Share only.
  const [shareOnly, setShareOnly] = useState(false);
  useEffect(() => { setRoute(saveRoute("image/png")); setShareOnly(saveUnavailableHere()); }, []);

  const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString(i18n.language, { month: "short", day: "numeric" }) : null);
  const birdName = bird?.name ?? view?.bird_name ?? "";
  const member = showMe && profile?.display_name ? t("flock.journeys.shareCard.from", "From {{name}}", { name: profile.display_name }) : null;

  // What the card says, or null while it loads (or when there's nothing to make).
  let card: { text: CardText; photos: (string | null)[]; skill: string } | null = null;
  let allowed = false;
  if (!compare && journey && bird) {
    allowed = canMakeJourneyCard({ kind, isMine: true });
    const skill = journey.template?.name ?? journey.custom_name ?? "";
    const photos = [pictureUrl ?? photoUrl(birdPhotos[bird.id])];
    if (kind === "finished") {
      card = {
        skill, photos, text: {
          eyebrow: t("flock.journeys.shareCard.finishedEyebrow", "{{skill}} · Finished!", { skill }),
          title: showBird
            ? t("flock.journeys.shareCard.finishedTitle", "{{name}} learned {{skill}}", { name: birdName, skill: skillInSentence(skill) })
            : t("flock.journeys.shareCard.finishedTitleNoName", "Learned {{skill}}", { skill: skillInSentence(skill) }),
          date: journey.finished_at ? t("flock.journeys.shareCard.finishedOn", "Finished {{date}}", { date: day(journey.finished_at) }) : null,
          member,
        },
      };
    } else {
      // A big moment: an update on this journey marked "This was a big moment".
      const m = ownUpdates?.find((x) => x.id === u && x.is_big_moment);
      if (m) {
        card = {
          skill, photos, text: {
            eyebrow: t("flock.journeys.shareCard.momentEyebrow", "{{skill}} · big moment", { skill }),
            title: showBird
              ? t("flock.journeys.shareCard.momentTitle", "A big moment for {{name}}!", { name: birdName })
              : t("flock.journeys.shareCard.momentTitleNoName", "A big moment!"),
            date: day(m.created_at),
            member,
          },
        };
      }
    }
  } else if (compare && view && updates) {
    const left = updates.find((u) => u.update_id === a);
    const right = updates.find((u) => u.update_id === b);
    allowed = canMakeJourneyCard({ kind, isMine: view.is_mine, comparePhotos: left && right ? 2 : 0 });
    if (allowed && left && right && stills) {
      card = {
        skill: view.skill, photos: [stills[left.update_id] ?? null, stills[right.update_id] ?? null], text: {
          eyebrow: view.finished_at
            ? t("flock.journeys.shareCard.compareEyebrowFinished", "{{skill}} · finished", { skill: view.skill })
            : view.skill,
          title: showBird
            ? t("flock.journeys.shareCard.compareTitle", "{{name}}, day one and now", { name: birdName })
            : t("flock.journeys.shareCard.compareTitleNoName", "Day one and now"),
          photoDates: [day(left.created_at) ?? "", day(right.created_at) ?? ""],
          member,
        },
      };
    }
  }
  // The member's own title replaces the card's (an empty field shows the card's again).
  const defaultTitle = card?.text.title ?? "";
  if (card) card = { ...card, text: { ...card.text, title: cardTitle(drawnTitle, defaultTitle) } };
  const framing = framings[size];
  const key = card ? JSON.stringify([size, card.text, card.photos.map((p) => (p ? `${p.length}:${p.slice(-80)}` : null)), compare || isDefaultFraming(framing) ? null : framing]) : "";

  useEffect(() => {
    if (!card || !pictureSettled) return;
    let gone = false;
    let url: string | null = null;
    setFailed(false);
    renderJourneyCard({ kind, size, photos: card.photos, text: card.text, framing: compare ? undefined : framing })
      .then((made) => {
        if (gone) return;
        url = URL.createObjectURL(made);
        setBlob(made);
        setPreview(url);
      })
      .catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
    // The key (and whether the picture has settled) holds everything the card is drawn from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, pictureSettled]);

  // Save as a video (PR 3), when the card uses a clip.
  const v = useCardVideo({ birdId, picture, kind, size, text: card?.text ?? null, framing });
  const videoFile = (b: Blob): ShareableFile | null =>
    card ? { blob: b, fileName: cardFileName([showBird ? birdName : null, card.skill], size, "mp4"), mimeType: "video/mp4" } : null;
  const runVideo = async (how: (f: ShareableFile) => Promise<SaveOutcome>) => {
    if (busy || v.making !== null) return;
    const blob = v.readyNow ?? (await v.make());
    const f = blob && videoFile(blob);
    if (!f) return;
    setBusy(true);
    // After a long export the browser may refuse to open the share sheet (it
    // wants a fresh tap); the "Your video is ready." line then asks for one.
    try { tell(await how(f)); } catch { /* the ready line stays */ } finally { setBusy(false); }
  };
  const act = (how: (f: ShareableFile) => Promise<SaveOutcome>) => (v.video ? runVideo(how) : run(how));
  const videoBlocked = v.video && (v.sourceState !== "ready" || v.making !== null);

  const cardFile = (): ShareableFile | null =>
    blob && card ? { blob, fileName: cardFileName([showBird ? birdName : null, card.skill], size), mimeType: "image/png" } : null;
  const tell = (r: SaveOutcome) => {
    if (r === "saved_photos") toast.success(t("flock.journeys.shareCard.savedPhotos", "Saved to your Photos."));
    else if (r === "downloaded") toast.success(t("flock.journeys.shareCard.saved", "The card is in your downloads, ready to post."));
    else if (r === "denied") {
      toast(t("flock.journeys.shareCard.photosDeniedTitle", "Kya & Co. can't add photos yet"), {
        description: nativePlatform() === "android"
          ? t("flock.journeys.shareCard.photosDeniedAndroid", "To save cards, open Settings, tap Apps, then Kya & Co., then Permissions, and allow Photos.")
          : t("flock.journeys.shareCard.photosDeniedIos", "To save cards, open Settings, tap Kya & Co., then Photos, and choose Add Photos Only."),
        duration: 10_000,
      });
    }
    // "shared" and "cancelled": the share sheet said all there is to say.
  };
  const run = async (how: (f: ShareableFile) => Promise<SaveOutcome>) => {
    const f = cardFile();
    if (!f || busy) return;
    setBusy(true);
    try { tell(await how(f)); }
    catch { toast.error(t("flock.journeys.shareCard.failed", "We couldn't make the card. Try again in a moment.")); }
    finally { setBusy(false); }
  };

  // Nothing to make: not the household's journey, an update that isn't a big
  // moment, or day one vs. now without both clips.
  const nothing = compare
    ? viewFetched && (!view || (!!updates && !allowed))
    : journeyFetched && !!birds && (kind !== "moment" || ownUpdatesFetched) && !card;
  const { w, h } = CARD_SIZES[size];
  const chip = (s: CardSize, label: string) => (
    <button type="button" onClick={() => setSize(s)} aria-pressed={size === s} data-testid={`card-size-${s}`}
      className="min-h-[40px] rounded-full px-3.5 text-[13.5px] font-[700]"
      style={size === s ? { background: K.forest, color: "#fff" } : { background: "#fff", color: K.forest, border: "1px solid #c9d3c8" }}>{label}</button>
  );
  const toggle = (label: string, on: boolean, set: (v: boolean) => void, testId: string) => (
    <div className="flex min-h-[52px] items-center gap-3 px-4" data-testid={testId}>
      <span className="min-w-0 flex-1 text-[15px] font-[700]">{label}</span>
      <KyaSwitch checked={on} onChange={set} label={label} />
    </div>
  );

  return (
    <FlockSubPage title={t("flock.journeys.shareCard.title", "Share card")} fallback={`/flock/journeys/${journeyId}`}>
      {nothing ? (
        <p className="m-0 rounded-[16px] bg-white p-4 text-[15px] leading-[1.45]" style={{ color: K.ink }} data-testid="card-unavailable">
          {t("flock.journeys.shareCard.unavailable", "A share card can be made only for your own birds' journeys.")}
        </p>
      ) : (
        <div className="flex flex-col gap-3" data-testid="share-card" data-kind={kind} data-size={size}>
          <div className="flex gap-2">
            {chip("post", t("flock.journeys.shareCard.post", "Post"))}
            {chip("story", t("flock.journeys.shareCard.story", "Story"))}
          </div>
          <div className="relative self-center overflow-hidden rounded-[16px]" style={{ width: size === "post" ? 280 : 250, aspectRatio: `${w} / ${h}`, background: K.forest }}>
            {v.video && v.duration !== null && (
              <span className="absolute left-3 top-3 z-[1] rounded-full px-2.5 py-1 text-[12px] font-[700] text-white" style={{ background: "rgba(18,41,31,.82)" }} data-testid="card-video-badge">
                ▶ {clockTime(clipWindow(v.duration, v.start).end - clipWindow(v.duration, v.start).start)}
              </span>
            )}
            {preview && !failed
              ? <img src={preview} alt={card?.text.title ?? ""} className="block size-full" data-testid="card-preview" />
              : failed && <p role="alert" className="m-0 p-4 text-[14px] text-white">{t("flock.journeys.shareCard.failed", "We couldn't make the card. Try again in a moment.")}</p>}
          </div>
          {pickable && (
            <ShareCardImageRow picture={picture} birdName={birdName} onChange={() => setPicking(true)}
              onAdjust={card?.photos[0] ? () => setFramingOpen(true) : undefined} />
          )}
          {rollFailed && (
            <p role="alert" className="m-0 text-[14px]" style={{ color: K.ink }} data-testid="card-image-failed">
              {t("flock.journeys.shareCard.failed", "We couldn't make the card. Try again in a moment.")}
            </p>
          )}
          <KyaCard>
            {toggle(t("flock.journeys.shareCard.showBird", "Show {{name}} name", { name: possessive(birdName, i18n.language) }), showBird, setShowBird, "card-show-bird")}
            {profile?.display_name && (
              <div style={{ borderTop: `1px solid ${K.line}` }}>{toggle(t("flock.journeys.shareCard.addMe", "Add my name"), showMe, setShowMe, "card-add-me")}</div>
            )}
          </KyaCard>
          {card && (
            <ShareCardWords value={customTitle ?? defaultTitle} edited={customTitle !== null}
              onChange={setCustomTitle} onReset={() => setCustomTitle(null)} />
          )}
          {pickable && <ShareCardVideoControls v={v} />}
          <div className="flex gap-2">
            {!shareOnly && <button type="button" onClick={() => void act(saveFile)} disabled={!blob || failed || busy || videoBlocked} data-testid="card-save"
              className="min-h-[48px] flex-1 rounded-full px-4 text-[15px] font-[700] text-white disabled:opacity-45" style={{ background: K.forest }}>
              {route === "download"
                ? t("flock.journeys.shareCard.saveImage", "Save image")
                : t("flock.journeys.shareCard.saveToPhotos", "Save to Photos")}
            </button>}
            <button type="button" onClick={() => void act(shareFile)} disabled={!blob || failed || busy || videoBlocked} data-testid="card-share"
              className={`min-h-[48px] rounded-full px-6 text-[15px] font-[700] disabled:opacity-45${shareOnly ? " flex-1 text-white" : ""}`}
              style={shareOnly ? { background: K.forest } : { background: "#fff", color: K.forest, border: "1px solid #c9d3c8" }}>
              {t("flock.journeys.shareCard.share", "Share")}
            </button>
          </div>
          {pickable && <ShareCardVideoStatus v={v} />}
          {route === "share_sheet" && !shareOnly && !v.video && (
            <p className="m-0 text-[13px] leading-[1.45]" style={{ color: K.quiet }} data-testid="card-hint">
              {t("flock.journeys.shareCard.saveHintIos", "Tap Save Image in the menu that opens to add the card to your Photos.")}
            </p>
          )}
          {route === "download" && !v.video && (
            <p className="m-0 text-[13px] leading-[1.45]" style={{ color: K.quiet }} data-testid="card-hint">
              {t("flock.journeys.shareCard.webHint", "On the web, this downloads the image so you can post it.")}
            </p>
          )}
        </div>
      )}
      {pickable && card && (
        <ShareCardFraming open={framingOpen} kind={kind} text={card.text} size={size} onSize={setSize}
          pictureUrl={card.photos[0] ?? null} framings={framings}
          onFraming={(s, f) => setFramings((old) => ({ ...old, [s]: f }))} onClose={() => setFramingOpen(false)} />
      )}
      {pickable && (
        <ShareCardImageSheet open={picking} items={media ?? []} loading={mediaLoading} birdName={birdName}
          selectedKey={recordKey} onPick={pickRecord} onPickFile={(f) => void pickFile(f)} onClose={() => setPicking(false)} />
      )}
    </FlockSubPage>
  );
}
