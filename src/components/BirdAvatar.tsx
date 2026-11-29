import { useState } from "react";
import { K } from "@/components/kya";

/** A photo to show: a URL, or a resized URL plus the full-size original to
 *  fall back to (useBirdPhotos, getFlockBirdPhotos). */
export type AvatarPhoto = { url: string; original?: string | null } | string | null | undefined;

/**
 * A round photo over an initial. The single way a bird (or a member) is drawn
 * as a circle.
 *
 * The photo fills the circle with object-fit: cover at the saved crop
 * (`position`, birds.photo_position, a CSS "X% Y%"), centred when there isn't
 * one. It relies on the image being the WHOLE photo: resized copies come from
 * `wholeImageAtWidth` (src/lib/imageTransform.ts), because a width-only
 * Supabase resize returned a thin strip that drew as a patch of feathers.
 *
 * The initial shows until the photo has loaded, and stays if it can't load
 * (after trying the original), so a slow or failed photo never leaves a gap.
 */
export function RoundPhoto({ name, photo, size, position, ring, testId, background = K.forest, color = "#fff", alt = "" }: {
  name: string;
  photo: AvatarPhoto;
  size: number;
  position?: string | null;
  ring?: string;
  testId?: string;
  background?: string;
  color?: string;
  alt?: string;
}) {
  const initial = (name.trim()[0] ?? "").toUpperCase();
  const src = typeof photo === "string" ? { url: photo, original: null } : photo ?? null;
  const [failed, setFailed] = useState<string[]>([]);
  const [loaded, setLoaded] = useState<string | null>(null);
  const candidates = src ? [src.url, src.original].filter((u, i, a): u is string => !!u && a.indexOf(u) === i) : [];
  const current = candidates.find((u) => !failed.includes(u)) ?? null;
  const showing = !!current && loaded === current;
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full font-[700]"
      data-photo={showing ? "loaded" : current ? "loading" : "initial"}
      data-testid={testId}
      style={{ width: size, height: size, background, color, fontSize: Math.round(size * 0.42), boxShadow: ring ? `0 0 0 2px ${ring}` : undefined }}
    >
      <span aria-hidden="true">{initial}</span>
      {current && (
        <img
          key={current}
          src={current}
          alt={alt}
          decoding="async"
          onLoad={() => setLoaded(current)}
          onError={() => setFailed((f) => [...f, current])}
          className="absolute inset-0 block size-full max-w-none object-cover"
          style={{ opacity: showing ? 1 : 0, objectPosition: position || "50% 50%" }}
        />
      )}
    </span>
  );
}

/** A bird's photo in a circle, or the bird's initial. */
export function BirdAvatar({ name, photo, size = 40, position, ring, testId = "bird-thumb", background, color, alt }: {
  name: string;
  photo?: AvatarPhoto;
  size?: number;
  position?: string | null;
  ring?: string;
  testId?: string;
  background?: string;
  color?: string;
  alt?: string;
}) {
  return <RoundPhoto name={name} photo={photo} size={size} position={position} ring={ring} testId={testId} background={background} color={color} alt={alt} />;
}
