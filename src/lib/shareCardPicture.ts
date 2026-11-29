import type { ShareCardItem } from "@/lib/shareCardMedia";

// The share card's current picture, and reading a still from a video the
// person picked from their camera roll (share card customization, PR 1).

/** What the card is using right now. */
export type CardPicture =
  | { from: "record"; item: ShareCardItem }
  | { from: "roll"; kind: "photo" | "clip"; url: string; file: File };

/** A still from a video file the person picked, at about one second in. The
 *  file stays on the phone. */
export async function stillFromVideoFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("This video can't be read."));
    });
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      video.currentTime = Math.min(1, (video.duration || 2) / 2);
    });
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally {
    URL.revokeObjectURL(url);
  }
}

