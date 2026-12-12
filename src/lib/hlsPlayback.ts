// Can this browser play a clip's HLS stream in a plain <video>? Yes in Safari
// and the iPhone app's WebKit view, where the app can then see the video's own
// errors and play two clips together in slow motion.
//
// Never on Android, whatever the browser answers. Android's web view says
// "maybe" and then hands the stream to the phone's own media player, which
// refuses Cloudflare's streams ("Unable to parse ID3 tag", error -1007), so
// every journey clip showed "We couldn't play this clip" (found testing app
// 1.4.0, Dec 12, 2026). Cloudflare's player works there, and it's what care
// plan clips already use.
export function hlsInVideoWorks(canPlayType: string, userAgent: string): boolean {
  return canPlayType !== "" && !/Android/i.test(userAgent);
}

/** The same question for the browser the page is open in. False on the server. */
export function playsHlsNatively(): boolean {
  if (typeof document === "undefined" || typeof navigator === "undefined") return false;
  try {
    return hlsInVideoWorks(document.createElement("video").canPlayType("application/vnd.apple.mpegurl"), navigator.userAgent);
  } catch { return false; }
}
