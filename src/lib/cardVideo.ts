import type { CardSize, Rect } from "@/lib/journeyCard";
import type { Framing } from "@/lib/cardFraming";

// The share card as a video (share card customization, PR 3): the card's
// design with the clip playing in its photo frame, made on the phone as an
// MP4 (H.264 video, AAC sound) with WebCodecs through Mediabunny, which is
// only loaded when someone makes a video. Plan and the spike behind these
// choices: docs/share-card-customization.md, section 3.
//
// The pure parts (sizes, the 30-second window) are pinned by
// scripts/card-video.test.ts; making the video needs a browser.

/** The longest video a card makes. */
export const MAX_SECONDS = 30;

/** Sizes to try, largest first: the phone uses the first its H.264 encoder
 *  accepts (the Android emulator stopped at 720p in the spike). Even numbers,
 *  which H.264 needs. */
export const SIZE_LADDER: Record<CardSize, [number, number][]> = {
  post: [[1080, 1350], [720, 900], [540, 676]],
  story: [[1080, 1920], [720, 1280], [540, 960]],
};

/** H.264 profiles to try: Baseline first (plays everywhere, and it's what
 *  worked on every phone in the spike; WebKit's encoder stalled on High),
 *  then Main and High for phones that only offer those. */
export const AVC_CODECS = ["avc1.42002a", "avc1.42001f", "avc1.4d0028", "avc1.640028"];

/** Bits per second for a size: ~6 Mbps for a 1080×1920 story, scaled by area. */
export function bitrateFor(w: number, h: number): number {
  return Math.round(6_000_000 * (w * h) / (1080 * 1920));
}

/** Which part of the clip the video uses: from `start` (clamped so a full 30
 *  seconds fit when the clip is long enough), up to 30 seconds. */
export function clipWindow(duration: number, start = 0): { start: number; end: number } {
  const d = Math.max(0, Number.isFinite(duration) ? duration : 0);
  const len = Math.min(MAX_SECONDS, d);
  const s = Math.min(Math.max(0, Number.isFinite(start) ? start : 0), Math.max(0, d - len));
  return { start: s, end: s + len };
}

/** "0:04", "1:23" for the Start at control. */
export function clockTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Why a video couldn't be made: no H.264 encoder on this phone (the card
 *  saves as a picture), or the clip couldn't be read. */
export class CardVideoError extends Error {
  constructor(public reason: "no_encoder" | "unreadable" | "cancelled", message?: string) {
    super(message ?? reason);
    this.name = "CardVideoError";
  }
}

/** Reading a clip: a dropped connection is worth two more tries; a clip this
 *  phone can't read never is. */
export function retryReadingClip(failures: number, error: unknown): boolean {
  return failures < 2 && !(error instanceof CardVideoError);
}

type Encoders = { codec: string; w: number; h: number } | null;

/** The first size and H.264 profile this phone can encode. */
export async function pickEncoder(size: CardSize): Promise<Encoders> {
  if (typeof VideoEncoder === "undefined") return null;
  for (const [w, h] of SIZE_LADDER[size]) {
    for (const codec of AVC_CODECS) {
      try {
        const r = await VideoEncoder.isConfigSupported({ codec, width: w, height: h, bitrate: bitrateFor(w, h), framerate: 30 });
        if (r.supported) return { codec, w, h };
      } catch { /* try the next */ }
    }
  }
  return null;
}

/** True when this phone can make card videos at all (checked before offering "Video"). */
export async function canMakeCardVideo(): Promise<boolean> {
  return (await pickEncoder("story")) !== null || (await pickEncoder("post")) !== null;
}

export type ClipSource = { url: string } | { file: File };

/** How long a clip is, and whether it has sound we can use. */
export async function readClipInfo(source: ClipSource): Promise<{ duration: number; hasSound: boolean }> {
  const MB = await import("mediabunny");
  const input = new MB.Input({ source: "url" in source ? new MB.UrlSource(source.url) : new MB.BlobSource(source.file), formats: MB.ALL_FORMATS });
  try {
    const vt = await input.getPrimaryVideoTrack();
    if (!vt || !(await vt.canDecode())) throw new CardVideoError("unreadable");
    const at = await input.getPrimaryAudioTrack();
    const hasSound = !!at && (await at.canDecode()) && (await MB.canEncodeAudio("aac"));
    return { duration: await input.computeDuration(), hasSound };
  } finally {
    input.dispose?.();
  }
}

/** Make the card video. `background` is the card drawn at 1080 wide with no
 *  photo; each clip frame goes into `photoRect` (1080-wide coordinates) with
 *  the chosen framing. */
export async function makeCardVideo(o: {
  source: ClipSource;
  size: CardSize;
  background: HTMLCanvasElement;
  photoRect: Rect;
  framing: Framing;
  start: number;
  sound: boolean;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}): Promise<Blob> {
  const MB = await import("mediabunny");
  const { drawCardPhoto } = await import("@/lib/journeyCard");
  const enc = await pickEncoder(o.size);
  if (!enc) throw new CardVideoError("no_encoder");

  const input = new MB.Input({ source: "url" in o.source ? new MB.UrlSource(o.source.url) : new MB.BlobSource(o.source.file), formats: MB.ALL_FORMATS });
  try {
    const vt = await input.getPrimaryVideoTrack();
    if (!vt || !(await vt.canDecode())) throw new CardVideoError("unreadable");
    const win = clipWindow(await input.computeDuration(), o.start);
    const length = Math.max(0.001, win.end - win.start);
    const at = o.sound ? await input.getPrimaryAudioTrack() : null;
    const withSound = !!at && (await at.canDecode()) && (await MB.canEncodeAudio("aac"));

    const canvas = document.createElement("canvas");
    canvas.width = enc.w;
    canvas.height = enc.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new CardVideoError("unreadable", "Canvas not available.");
    const k = enc.w / 1080;

    const output = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: "in-memory" }), target: new MB.BufferTarget() });
    const video = new MB.CanvasSource(canvas, { codec: "avc", fullCodecString: enc.codec, bitrate: bitrateFor(enc.w, enc.h) });
    output.addVideoTrack(video, { frameRate: 30 });
    const audio = withSound ? new MB.AudioBufferSource({ codec: "aac", bitrate: 128_000 }) : null;
    if (audio) output.addAudioTrack(audio);
    await output.start();

    const cancelIfAsked = async () => {
      if (o.signal?.aborted) { await output.cancel(); throw new CardVideoError("cancelled"); }
    };
    // Video and sound are fed side by side: the MP4 writer interleaves the two
    // tracks and waits for the slower one, so feeding all the video first stalls.
    // Frames come in order (not by seeking each one: the spike showed seeking
    // per frame is ~3× slower).
    const feedVideo = async () => {
      const frames = new MB.CanvasSink(vt);
      for await (const f of frames.canvases(win.start, win.end)) {
        await cancelIfAsked();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(o.background, 0, 0, enc.w, enc.h);
        ctx.setTransform(k, 0, 0, k, 0, 0);
        drawCardPhoto(ctx, f.canvas, f.canvas.width, f.canvas.height, o.photoRect, o.framing);
        const t = Math.max(0, f.timestamp - win.start);
        await video.add(t, Math.max(1 / 60, Math.min(f.duration || 1 / 30, length - t)));
        o.onProgress?.(Math.min(0.97, t / length));
      }
    };
    const feedSound = async () => {
      if (!audio || !at) return;
      const sounds = new MB.AudioBufferSink(at);
      for await (const s of sounds.buffers(win.start, win.end)) {
        await cancelIfAsked();
        await audio.add(s.buffer);
      }
    };
    await Promise.all([feedVideo(), feedSound()]);
    await cancelIfAsked();
    await output.finalize();
    o.onProgress?.(1);
    return new Blob([output.target.buffer!], { type: "video/mp4" });
  } catch (e) {
    if (e instanceof CardVideoError) throw e;
    throw new CardVideoError("unreadable", String((e as Error)?.message ?? e));
  } finally {
    input.dispose?.();
  }
}
