// What the owner's screens do with a clip's status while Cloudflare processes
// it. No server code and no browser code here, so scripts/clip-status.test.ts
// can run it. The status comes from getClipStatus (clips.functions.ts).

import type { StreamStatus } from "./cloudflareStream.server";

/** The one answer for a clip that isn't there: never registered, on a bird the
 *  caller can't see, or already deleted. It says nothing about which, so it
 *  can't reveal whether a clip exists. */
export type ClipGone = { gone: true };

export type ClipStatus = (StreamStatus & { gone?: false }) | ClipGone;

type GetStatus = () => Promise<ClipStatus>;

const WAIT_MS = 150_000; // ~2.5 min
const WAIT_INTERVAL_MS = 2_500;

/** Poll a just-uploaded clip until it's ready. Best-effort: a status check that
 *  fails is tried again (the server has already reported it). Stops at once
 *  when the clip is gone, because the owner replaced or removed it. Throws only
 *  when the video itself couldn't be processed. */
export async function waitForClipReady(
  getStatus: GetStatus,
  clock: { now: () => number; sleep: (ms: number) => Promise<void> } = {
    now: Date.now,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  },
): Promise<"ready" | "gone" | "timeout"> {
  const deadline = clock.now() + WAIT_MS;
  while (clock.now() < deadline) {
    let s: ClipStatus | null = null;
    try { s = await getStatus(); } catch { /* try again below */ }
    if (s?.gone) return "gone";
    if (s?.readyToStream) return "ready";
    if (s?.state === "error") throw new Error("This video couldn't be processed. Please try a different clip.");
    await clock.sleep(WAIT_INTERVAL_MS);
  }
  return "timeout";
}

export type ClipPreview = {
  // none: no clip · processing: uploaded, still transcoding · ready: playable
  status: "none" | "processing" | "ready";
  url: string | null;
  /** Length in seconds, when the video service reports it. */
  duration?: number | null;
};

/** One look at a clip for its preview. Null means "still processing, look again
 *  later". A clip that's gone is no clip, and no playback link is asked for. */
export async function checkClipPreview(opts: {
  getStatus: GetStatus;
  resolveUrl: () => Promise<string | null>;
  /** True once we've waited long enough to try playing it anyway. */
  pastDeadline: () => boolean;
  cancelled: () => boolean;
}): Promise<ClipPreview | null> {
  let ready = false;
  let duration: number | null = null;
  try {
    const s = await opts.getStatus();
    if (s?.gone) return { status: "none", url: null };
    ready = !!s?.readyToStream;
    duration = typeof s?.duration === "number" && s.duration > 0 ? s.duration : null;
  } catch {
    ready = true; // status unknown — don't trap the clip in "processing"
  }
  if (opts.cancelled() || !(ready || opts.pastDeadline())) return null;
  const url = await opts.resolveUrl();
  return { status: url ? "ready" : "none", url, duration };
}
