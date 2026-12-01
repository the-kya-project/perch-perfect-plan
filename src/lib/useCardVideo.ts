import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getShareCardClip } from "@/lib/shareCardMedia.functions";
import { CardVideoError, canMakeCardVideo, clipWindow, makeCardVideo, readClipInfo, type ClipSource } from "@/lib/cardVideo";
import { drawJourneyCard, type CardKind, type CardSize, type CardText } from "@/lib/journeyCard";
import type { Framing } from "@/lib/cardFraming";
import type { CardPicture } from "@/lib/shareCardPicture";

// The share card's video state (share card customization, PR 3): whether a
// video can be made, where the clip comes from, its length and sound, Start
// at, making it, and the finished video for exactly the current settings.

export type CardFormat = "picture" | "video";

/** Everything the screen needs to offer, make and hand over a card video. */
export function useCardVideo(o: {
  birdId: string | null | undefined;
  picture: CardPicture | null;
  kind: CardKind;
  size: CardSize;
  text: CardText | null;
  framing: Framing;
}) {
  const isClip = !!o.picture && (o.picture.from === "roll" ? o.picture.kind === "clip" : o.picture.item.kind === "clip");
  const [encoderOk, setEncoderOk] = useState<boolean | null>(null);
  useEffect(() => { void canMakeCardVideo().then(setEncoderOk, () => setEncoderOk(false)); }, []);
  const available = isClip && encoderOk === true;
  const [format, setFormat] = useState<CardFormat>("video");
  const video = available && format === "video";
  const [sound, setSound] = useState(true);
  const [start, setStart] = useState(0);
  const pictureId = o.picture ? (o.picture.from === "record" ? o.picture.item.key : o.picture.url) : null;
  useEffect(() => { setStart(0); setFormat("video"); }, [pictureId]);

  // Where the clip's bytes come from: the camera-roll file, or Cloudflare's MP4 (asked for again while it's being made).
  const recordClip = o.picture?.from === "record" && o.picture.item.kind === "clip" ? o.picture.item.key : null;
  const startedAt = useRef(Date.now());
  useEffect(() => { startedAt.current = Date.now(); }, [recordClip]);
  const { data: remote } = useQuery({
    queryKey: ["flock", "journeys", "card-clip", o.birdId, recordClip],
    enabled: video && !!recordClip && !!o.birdId,
    staleTime: 50 * 60_000,
    retry: false,
    queryFn: () => getShareCardClip({ data: { shareCardBirdId: o.birdId!, shareCardClip: recordClip! } }),
    // Cloudflare makes a clip's first MP4 in a minute or two: ask again every 3 s, for up to 3 minutes.
    refetchInterval: (q) => (q.state.data?.status === "preparing" && Date.now() - startedAt.current < 180_000 ? 3000 : false),
  });
  const source: ClipSource | null = useMemo(() => {
    if (o.picture?.from === "roll" && o.picture.kind === "clip") return { file: o.picture.file };
    if (remote?.status === "ready") return { url: remote.url };
    return null;
  }, [o.picture, remote]);
  const sourceState: "idle" | "preparing" | "ready" | "unavailable" =
    !video ? "idle" : source ? "ready" : remote?.status === "unavailable" ? "unavailable" : "preparing";

  const { data: info, isError: infoFailed } = useQuery({
    queryKey: ["flock", "journeys", "card-clip-info", pictureId, !!source],
    enabled: video && !!source,
    staleTime: Infinity,
    retry: false,
    queryFn: () => readClipInfo(source!),
  });

  // Making it, and the finished video for exactly these settings.
  const settings = JSON.stringify([pictureId, o.size, o.text, o.framing, sound && !!info?.hasSound, clipWindow(info?.duration ?? 0, start)]);
  const [ready, setReady] = useState<{ settings: string; blob: Blob } | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => { setFailed(false); }, [settings]);

  const make = async (): Promise<Blob | null> => {
    if (ready?.settings === settings) return ready.blob;
    if (!source || !o.text || percent !== null) return null;
    setFailed(false);
    setPercent(0);
    abort.current = new AbortController();
    let lock: { release: () => Promise<void> } | null = null;
    try { lock = await (navigator as any).wakeLock?.request("screen"); } catch { /* fine without */ }
    try {
      const { canvas, layout } = await drawJourneyCard({ kind: o.kind, size: o.size, photos: [null], text: o.text });
      const blob = await makeCardVideo({
        source, size: o.size, background: canvas, photoRect: layout.photos[0], framing: o.framing,
        start, sound: sound && !!info?.hasSound, signal: abort.current.signal,
        onProgress: (f) => setPercent(Math.round(f * 100)),
      });
      setReady({ settings, blob });
      return blob;
    } catch (e) {
      if (!(e instanceof CardVideoError && e.reason === "cancelled")) setFailed(true);
      return null;
    } finally {
      setPercent(null);
      abort.current = null;
      try { await lock?.release(); } catch { /* ignore */ }
    }
  };
  const cancel = () => abort.current?.abort();

  return {
    available, format, setFormat, video, sound, setSound, hasSound: !!info?.hasSound,
    duration: info?.duration ?? null, start, setStart, sourceState: infoFailed ? "unavailable" as const : sourceState,
    making: percent, failed, readyNow: ready?.settings === settings ? ready.blob : null, make, cancel,
  };
}

export type CardVideoState = ReturnType<typeof useCardVideo>;

