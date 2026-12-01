import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, BadgeCheck, BookOpen, ExternalLink, FileText, Layers, ListChecks, Loader2, PlayCircle, Link2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { K, KyaHeading } from "@/components/kya";
import { ReadyClip } from "@/components/flock/JourneyClipView";
import type { LibraryCard, LibraryResource, LibraryVideo } from "@/lib/flockLibrary";
import { loadTicks, saveTicks } from "@/lib/flockLibrary";
import { centredPosition, focusPosition, pic, type LibraryPic } from "@/lib/flockLibraryRules";
import type { LibraryResourceType, LibrarySubject } from "@/lib/flockNav";
import { parseBody, type Inline } from "@/lib/libraryMarkdown";

// The library's shared pieces: labels, the list card, the vet badge and the
// whole resource view (the member detail page and the admin preview draw the
// same thing). Flock code only.

export function resourceTypeLabel(t: TFunction, v: LibraryResourceType): string {
  switch (v) {
    case "guide": return t("flock.library.type.guide", "Guide");
    case "checklist": return t("flock.library.type.checklist", "Checklist");
    case "video": return t("flock.library.type.video", "Video");
    case "link": return t("flock.library.type.link", "Link");
  }
}

export function subjectLabel(t: TFunction, v: LibrarySubject): string {
  switch (v) {
    case "foraging": return t("flock.library.foraging", "Foraging");
    case "diet": return t("flock.library.diet", "Diet");
    case "training": return t("flock.library.training", "Training");
    case "hormones": return t("flock.library.hormones", "Hormones");
    case "conservation": return t("flock.library.conservation", "Conservation");
  }
}

export function ResourceTypeIcon({ type, className = "size-4" }: { type: LibraryResourceType; className?: string }) {
  const Icon = type === "checklist" ? ListChecks : type === "video" ? PlayCircle : type === "link" ? Link2 : BookOpen;
  return <Icon className={className} aria-hidden="true" />;
}

/** "Reviewed by an avian vet": shown only when the resource's flag is on. */
export function VetBadge({ reviewer, on }: { reviewer?: string | null; on?: string | null }) {
  const { t, i18n } = useTranslation();
  const when = on ? new Date(`${on}T12:00:00`).toLocaleDateString(i18n.language, { month: "short", day: "numeric", year: "numeric" }) : null;
  const detail = [reviewer, when].filter(Boolean).join(" · ");
  return (
    <span data-testid="vet-badge" className="inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-[700]" style={{ background: K.lime, color: K.forest }}>
      <BadgeCheck className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 truncate">
        {t("flock.library.vetReviewed", "Reviewed by an avian vet")}
        {detail && <span className="font-normal"> · {detail}</span>}
      </span>
    </span>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[12.5px] font-[700]" style={{ color: K.forest, border: `1px solid ${K.line}` }}>{children}</span>;
}

/** The picture for a card: its cover photo, else its video's thumbnail. */
export function cardPicture(
  r: Pick<LibraryCard, "id" | "cover_path" | "cover_focus_x" | "cover_focus_y">,
  urls: Record<string, string> | undefined, videos: Record<string, LibraryVideo> | undefined,
): LibraryPic | undefined {
  const cover = r.cover_path ? urls?.[r.cover_path] : undefined;
  if (cover) return pic(cover, r.cover_focus_x, r.cover_focus_y);
  const v = videos?.[r.id];
  return v?.status === "ready" ? pic(v.thumbnail) : undefined;
}

/** A cover cropped to its frame (object-cover) with its focus point in the
 *  middle of the frame, as far as the photo's edges allow (centredPosition).
 *  The first render uses the plain position so it matches the server; once
 *  the photo's size is known, and whenever the frame changes size, it
 *  centres the point. */
export function FocusImg({ url, x, y, className, testId, lazy = false }: {
  url: string; x?: number | null; y?: number | null; className: string; testId?: string; lazy?: boolean;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [position, setPosition] = useState(() => focusPosition(x, y));
  useEffect(() => {
    const img = ref.current;
    if (!img) return;
    const update = () => {
      const r = img.getBoundingClientRect();
      setPosition(img.naturalWidth && img.naturalHeight && r.width && r.height
        ? centredPosition(x, y, img.naturalWidth, img.naturalHeight, r.width, r.height)
        : focusPosition(x, y));
    };
    update();
    img.addEventListener("load", update);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    ro?.observe(img);
    return () => { img.removeEventListener("load", update); ro?.disconnect(); };
  }, [url, x, y]);
  return (
    <img ref={ref} src={url} alt="" draggable={false} className={className} style={{ objectPosition: position }}
      loading={lazy ? "lazy" : undefined} data-testid={testId} data-focus={`${x ?? 50},${y ?? 50}`} />
  );
}

/** "Episode 2", for a resource in a numbered series. */
export function episodeLabel(t: TFunction, n: number | null): string | null {
  return n == null ? null : t("flock.library.episode", "Episode {{n}}", { n });
}

/** One resource in the Library list: cover or video thumbnail (if any), type,
 *  title, summary. In a series list it shows its episode number. */
export function ResourceCard({ r, picture, showEpisode = false }: { r: LibraryCard; picture?: LibraryPic; showEpisode?: boolean }) {
  const { t } = useTranslation();
  const episode = showEpisode ? episodeLabel(t, r.episode_number) : null;
  return (
    <li>
      <Link to="/flock/library/$resourceId" params={{ resourceId: r.id }} data-resource={r.id}
        className="flex gap-3 rounded-[20px] bg-white p-3 active:scale-[0.99]" style={{ border: `1px solid ${K.line}`, color: K.forest }}>
        <span className="relative grid size-[76px] shrink-0 place-items-center overflow-hidden rounded-[14px]" style={{ background: K.mist }}>
          {picture
            ? <FocusImg url={picture.url} x={picture.x} y={picture.y} className="absolute inset-0 size-full object-cover" lazy />
            : <ResourceTypeIcon type={r.resource_type} className="size-7" />}
          {picture && r.has_video && (
            <span className="absolute inset-0 grid place-items-center" style={{ background: "rgba(18,41,31,.25)" }}>
              <PlayCircle className="size-7 text-white" aria-hidden="true" />
            </span>
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center gap-1.5 text-[12.5px] font-[700] uppercase tracking-[0.04em]" style={{ color: K.moss }}>
            <ResourceTypeIcon type={r.resource_type} className="size-3.5" />
            {resourceTypeLabel(t, r.resource_type)}
            {r.vet_reviewed && (
              <span className="inline-flex items-center gap-1 normal-case tracking-normal" style={{ color: K.forest }} data-testid="card-vet">
                · <BadgeCheck className="size-3.5" aria-hidden="true" />{t("flock.library.vetShort", "Vet reviewed")}
              </span>
            )}
          </span>
          {episode && <span className="text-[13px] font-[700]" style={{ color: K.quiet }} data-testid="card-episode">{episode}</span>}
          <span className="text-[16px] font-[700] leading-[1.3]">{r.title}</span>
          {r.summary && <span className="line-clamp-2 text-[14px] leading-[1.45]" style={{ color: K.ink }}>{r.summary}</span>}
        </span>
      </Link>
    </li>
  );
}

// The pale fill a grid tile's cover takes when it has no picture, one per type
// (the closest existing tokens to the mockup's samples).
const TYPE_FILL: Record<LibraryResourceType, string> = {
  guide: K.limeLight, checklist: K.paleGreen, video: K.amberBg, link: "var(--sage-100)",
};

// In a desktop window (CD7, mockup Library.dc.html) the tile gets the
// mockup's 18px corners, a 16:10 cover, a shadow on hover and a focus ring;
// phones, the Duo and iPads never match desk:, so they keep the tile as it is.
const TILE_CLASS = "flex h-full flex-col overflow-hidden rounded-[16px] bg-white active:scale-[0.99] desk:rounded-[18px]! desk:transition-shadow desk:hover:shadow-[0_2px_10px_rgba(26,61,46,0.10)] desk:outline-none desk:focus-visible:outline desk:focus-visible:outline-2 desk:focus-visible:outline-offset-2 desk:focus-visible:outline-[#2d6a4f]";
const TILE_COVER = "relative grid h-24 shrink-0 place-items-center overflow-hidden desk:h-auto! desk:aspect-[16/10]";
const TILE_STYLE = { border: "1px solid var(--sage-100)", color: K.forest } as const;
const EYEBROW_CLASS = "truncate text-[11px] font-[700] uppercase tracking-[0.06em]";

/** One resource in the Library's two-column grid (backlog CR9, Final-06):
 *  the cover on top (or the type's pale color with its icon), the small vet
 *  badge on it, TYPE · SUBJECT (its first subject), and the title. */
export function ResourceTile({ r, picture }: { r: LibraryCard; picture?: LibraryPic }) {
  const { t } = useTranslation();
  const eyebrow = [resourceTypeLabel(t, r.resource_type), r.topics[0] ? subjectLabel(t, r.topics[0]) : null].filter(Boolean).join(" · ");
  return (
    <li>
      <Link to="/flock/library/$resourceId" params={{ resourceId: r.id }} data-resource={r.id} className={TILE_CLASS} style={TILE_STYLE}>
        <span className={TILE_COVER} style={{ background: TYPE_FILL[r.resource_type] }}>
          {picture
            ? <FocusImg url={picture.url} x={picture.x} y={picture.y} className="absolute inset-0 size-full object-cover" lazy />
            : <ResourceTypeIcon type={r.resource_type} className="size-7" />}
          {picture && r.has_video && (
            <span className="absolute inset-0 grid place-items-center" style={{ background: "rgba(18,41,31,.25)" }}>
              <PlayCircle className="size-7 text-white" aria-hidden="true" />
            </span>
          )}
          {r.vet_reviewed && (
            <span data-testid="card-vet" className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-[700]" style={{ background: K.lime, color: K.forest }}>
              <BadgeCheck className="size-3" aria-hidden="true" />{t("flock.library.vetShort", "Vet reviewed")}
            </span>
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-1 px-3 pb-3 pt-2.5">
          <span className={EYEBROW_CLASS} style={{ color: "var(--teal-on-cream)" }} data-testid="tile-eyebrow">{eyebrow}</span>
          <span className="line-clamp-2 text-[15px] font-[700] leading-[1.25]">{r.title}</span>
        </span>
      </Link>
    </li>
  );
}

/** A series in the grid: one tile for all its episodes, opening the series page. */
export function SeriesTile({ seriesId, name, count, picture }: { seriesId?: string | null; name: string; count: number; picture?: LibraryPic }) {
  const { t } = useTranslation();
  return (
    <li>
      <Link to="/flock/library/series" search={seriesId ? { id: seriesId } : { name }} data-series={name} className={TILE_CLASS} style={TILE_STYLE}>
        <span className={TILE_COVER} style={{ background: TYPE_FILL.video }}>
          {picture ? <FocusImg url={picture.url} x={picture.x} y={picture.y} className="absolute inset-0 size-full object-cover" lazy testId="series-picture" /> : <Layers className="size-7" aria-hidden="true" />}
        </span>
        <span className="flex min-w-0 flex-col gap-1 px-3 pb-3 pt-2.5">
          <span className={EYEBROW_CLASS} style={{ color: "var(--teal-on-cream)" }}>{t("flock.library.series", "Series")}</span>
          <span className="line-clamp-2 text-[15px] font-[700] leading-[1.25]">{name}</span>
          <span className="text-[13px]" style={{ color: K.quiet }} data-testid="series-count">
            {t("flock.library.episodeCount", "{{count}} episodes", { count, defaultValue_one: "{{count}} episode" })}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** A chapter on a series page: its picture (its cover, else its first
 *  episode's), "Chapter n", title and summary. A series' episodes without a
 *  chapter sit under "More episodes" (chapter null). */
export function ChapterHeader({ chapter, n, picture }: { chapter: { title: string; summary: string } | null; n: number; picture?: LibraryPic }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3 pt-2" data-testid="chapter-header">
      {chapter && (
        <span className="relative grid size-[60px] shrink-0 place-items-center overflow-hidden rounded-[14px]" style={{ background: K.mist, color: K.forest }}>
          {picture ? <FocusImg url={picture.url} x={picture.x} y={picture.y} className="absolute inset-0 size-full object-cover" lazy testId="chapter-picture" /> : <Layers className="size-6" aria-hidden="true" />}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {chapter && (
          <span className="text-[12.5px] font-[700] uppercase tracking-[0.04em]" style={{ color: K.moss }}>
            {t("flock.library.chapterN", "Chapter {{n}}", { n })}
          </span>
        )}
        <h3 className="m-0 text-[18px] font-[700] leading-[1.3]" style={{ color: K.forest }} data-testid="chapter-title">
          {chapter ? chapter.title : t("flock.library.moreEpisodes", "More episodes")}
        </h3>
        {chapter?.summary && <span className="text-[14px] leading-[1.45]" style={{ color: K.ink }}>{chapter.summary}</span>}
      </span>
    </div>
  );
}

/** A library video at its own shape (16:9 until Cloudflare says otherwise),
 *  never taller than most of the screen. Never the player's own error: a
 *  message while it's being prepared, and one if it can't play. */
export function LibraryVideoPlayer({ video, loading, title, onRetry }: { video: LibraryVideo | undefined; loading: boolean; title: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const key = video?.status === "ready" ? video.hls : video?.status;
  useEffect(() => { setFailed(false); }, [key]);
  const ratio = video?.status === "ready" && video.width && video.height ? Math.min(Math.max(video.width / video.height, 9 / 16), 21 / 9) : 16 / 9;
  const phase = failed ? "failed" : video ? video.status : loading ? "loading" : "failed";
  const text = phase === "loading" ? t("flock.library.videoLoading", "Loading the video…")
    : phase === "processing" ? t("flock.library.videoProcessing", "This video is still being prepared. Check back in a few minutes.")
    : t("flock.library.videoFailed", "We couldn't play this video. Try again in a moment.");
  return (
    <div className="relative mx-auto overflow-hidden rounded-[20px] bg-black" data-testid="library-video" data-phase={phase}
      style={{ aspectRatio: String(ratio), width: `min(100%, 70vh * ${ratio.toFixed(4)})` }}>
      {video?.status === "ready" && !failed
        ? <ReadyClip clip={{ updateId: video.id, ...video }} title={title} muted={false} onFail={() => setFailed(true)} />
        : (
          <div className="absolute inset-0 grid place-items-center p-4 text-center text-white" style={{ background: "linear-gradient(180deg,#3b5d4c,#1d3328)" }}
            role={phase === "failed" ? "alert" : "status"}>
            <div className="flex max-w-[92%] flex-col items-center gap-2">
              {phase === "failed" ? <AlertTriangle className="size-6" style={{ color: K.sunflower }} aria-hidden="true" /> : <Loader2 className="size-6 animate-spin" style={{ color: K.lime }} aria-hidden="true" />}
              <p className="m-0 text-[15px] font-[700] leading-[1.4]">{text}</p>
              {phase !== "loading" && onRetry && (
                <button type="button" onClick={() => { setFailed(false); onRetry(); }} data-testid="video-retry"
                  className="min-h-[44px] rounded-full px-5 text-[14px] font-[700]" style={{ background: K.sunflower, color: K.forest }}>
                  {t("flock.journeys.clip.retry", "Try again")}
                </button>
              )}
            </div>
          </div>
        )}
    </div>
  );
}

function Inlines({ content }: { content: Inline[] }) {
  return (
    <>
      {content.map((n, i) => {
        if (n.kind === "strong") return <strong key={i}>{n.text}</strong>;
        if (n.kind === "em") return <em key={i}>{n.text}</em>;
        if (n.kind === "link") {
          return <a key={i} href={n.href} target="_blank" rel="noopener noreferrer" className="font-[700] underline underline-offset-2" style={{ color: K.moss }}>{n.text}</a>;
        }
        return <span key={i}>{n.text}</span>;
      })}
    </>
  );
}

/** The body, drawn from the safe Markdown subset (never as HTML). Checklist
 *  boxes can be ticked; ticks stay on this device (`tickKey`), or nowhere. */
export function ResourceBody({ body, tickKey }: { body: string; tickKey?: string }) {
  const blocks = useMemo(() => parseBody(body), [body]);
  const [ticks, setTicks] = useState<number[]>([]);
  useEffect(() => { setTicks(tickKey ? loadTicks(tickKey) : []); }, [tickKey]);
  const toggle = (n: number) => setTicks((cur) => {
    const next = cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n];
    if (tickKey) saveTicks(tickKey, next);
    return next;
  });
  let item = 0;
  return (
    <div className="flex flex-col gap-3 text-[16px] leading-[1.6]" style={{ color: K.ink }} data-testid="resource-body">
      {blocks.map((b, i) => {
        if (b.kind === "heading") {
          return <KyaHeading key={i} as={b.level === 2 ? "h2" : "h3"} size={b.level === 2 ? 21 : 18} className="mt-2"><span style={{ color: K.forest }}><Inlines content={b.content} /></span></KyaHeading>;
        }
        if (b.kind === "quote") {
          return <p key={i} className="m-0 rounded-[16px] px-4 py-3" style={{ background: K.lime, color: K.forest }}><Inlines content={b.content} /></p>;
        }
        if (b.kind === "list") {
          const Tag = b.ordered ? "ol" : "ul";
          return (
            <Tag key={i} className={`m-0 flex flex-col gap-1.5 pl-6 ${b.ordered ? "list-decimal" : "list-disc"}`}>
              {b.items.map((c, j) => <li key={j}><Inlines content={c} /></li>)}
            </Tag>
          );
        }
        if (b.kind === "checklist") {
          return (
            <ul key={i} className="m-0 flex list-none flex-col gap-1 p-0" data-testid="checklist">
              {b.items.map((c, j) => {
                const n = item++;
                const on = ticks.includes(n) !== c.checked;
                return (
                  <li key={j}>
                    <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[14px] bg-white px-3 py-2.5" style={{ border: `1px solid ${K.line}` }}>
                      <input type="checkbox" checked={on} onChange={() => toggle(n)} className="mt-1 size-5 shrink-0" style={{ accentColor: K.forest }} />
                      <span className={on ? "line-through opacity-70" : ""}><Inlines content={c.content} /></span>
                    </label>
                  </li>
                );
              })}
            </ul>
          );
        }
        return <p key={i} className="m-0"><Inlines content={b.content} /></p>;
      })}
    </div>
  );
}

/** A whole resource: cover, type, title, summary, vet badge, tags, the link
 *  or PDF, then the body. The member page and the admin preview share it. */
export function ResourceView({ r, urls, tickKey, video, above }: {
  r: Pick<LibraryResource, "title" | "summary" | "body" | "resource_type" | "topics" | "species" | "cover_path" | "external_url" | "attachment_path" | "vet_reviewed" | "vet_reviewer" | "vet_reviewed_on" | "cover_focus_x" | "cover_focus_y">;
  urls: Record<string, string> | undefined;
  tickKey?: string;
  /** An uploaded video, shown at the top in place of the cover photo. */
  video?: { video: LibraryVideo | undefined; loading: boolean; onRetry?: () => void };
  /** Shown above the title (the series line on an episode page). */
  above?: ReactNode;
}) {
  const { t } = useTranslation();
  const cover = !video && r.cover_path ? urls?.[r.cover_path] : undefined;
  const pdf = r.attachment_path ? urls?.[r.attachment_path] : undefined;
  const linkLabel = r.resource_type === "video" ? t("flock.library.watch", "Watch the video") : t("flock.library.open", "Open the link");
  return (
    <article className="flex flex-col gap-4" data-testid="resource-view">
      {video && <LibraryVideoPlayer video={video.video} loading={video.loading} title={r.title} onRetry={video.onRetry} />}
      {cover && <FocusImg url={cover} x={r.cover_focus_x} y={r.cover_focus_y} className="max-h-[300px] w-full rounded-[20px] object-cover" testId="resource-cover" />}
      <div className="flex flex-col gap-2.5">
        {above}
        <span className="flex items-center gap-1.5 text-[13px] font-[700] uppercase tracking-[0.04em]" style={{ color: K.moss }} data-testid="resource-type">
          <ResourceTypeIcon type={r.resource_type} />{resourceTypeLabel(t, r.resource_type)}
        </span>
        <KyaHeading as="h2" size={26}><span style={{ color: K.forest }}>{r.title || t("flock.library.untitled", "Untitled")}</span></KyaHeading>
        {r.summary && <p className="m-0 text-[16.5px] leading-[1.5]" style={{ color: K.ink }}>{r.summary}</p>}
        {r.vet_reviewed && <div><VetBadge reviewer={r.vet_reviewer} on={r.vet_reviewed_on} /></div>}
        {(r.topics.length > 0 || r.species.length > 0) && (
          <div className="flex flex-wrap gap-1.5" data-testid="resource-tags" aria-label={t("flock.library.tags", "Tags")}>
            {r.topics.map((s) => <Tag key={s}>{subjectLabel(t, s)}</Tag>)}
            {r.species.map((s) => <Tag key={`sp-${s}`}>{s}</Tag>)}
          </div>
        )}
      </div>
      {(r.external_url || r.attachment_path) && (
        <div className="flex flex-col gap-2">
          {r.external_url && (
            <a href={r.external_url} target="_blank" rel="noopener noreferrer" data-testid="resource-link"
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border-2 px-6 text-[16px] font-[700]"
              style={{ background: K.sunflower, borderColor: K.forest, color: K.forest }}>
              <ExternalLink className="size-5" aria-hidden="true" />{linkLabel}
            </a>
          )}
          {r.attachment_path && (pdf
            ? (
              <a href={pdf} target="_blank" rel="noopener noreferrer" data-testid="resource-pdf"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 bg-white px-4 text-[15px] font-[700]"
                style={{ borderColor: K.forest, color: K.forest }}>
                <FileText className="size-5" aria-hidden="true" />{t("flock.library.pdf", "Open the PDF")}
              </a>
            )
            : <p className="m-0 text-[14px]" style={{ color: K.quiet }}>{t("flock.library.pdfLoading", "Getting the PDF ready…")}</p>)}
        </div>
      )}
      {r.body.trim() && <ResourceBody body={r.body} tickKey={tickKey} />}
    </article>
  );
}
