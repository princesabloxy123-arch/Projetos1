import { ExternalLink, Globe, Loader2, Play } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '../types';
import {
  getDisplayHost,
  getYoutubeVideoId,
  isSafeHttpOrRelativeUrl,
  parseVideoSource,
} from '../utils/video';

interface MiniProjectMarqueeProps {
  projects: ProjectItem[];
  onExpandProject: (project: ProjectItem) => void;
  reverse?: boolean;
  paused?: boolean;
  initialDelayMs?: number;
  onHoverChange?: (hovered: boolean) => void;
}

interface MiniCardProps {
  project: ProjectItem;
  onExpand: (project: ProjectItem) => void;
  stripRootRef: React.RefObject<HTMLDivElement | null>;
  isStripOnScreen: boolean;
  canLoad: boolean;
  onSettled: () => void;
}

const MiniCard: React.FC<MiniCardProps> = ({
  project,
  onExpand,
  stripRootRef,
  isStripOnScreen,
  canLoad,
  onSettled,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [isVisibleInStrip, setIsVisibleInStrip] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);

  const safeUrl = isSafeHttpOrRelativeUrl(project.url) ? project.url : 'https://example.com';
  const displayHost = getDisplayHost(safeUrl);
  const parsedVideo = parseVideoSource(safeUrl);
  const youtubeId = getYoutubeVideoId(safeUrl);
  const coverImage =
    project.thumbnailUrl ||
    (youtubeId ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg` : '');
  const isDirectMp4 = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(safeUrl);
  const isVideoEmbed = parsedVideo.kind === 'youtube' || parsedVideo.kind === 'vimeo';

  useEffect(() => {
    setIframeLoaded(false);
    setImgFailed(false);
  }, [project.url, project.thumbnailUrl]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisibleInStrip(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        setIsVisibleInStrip(entries.some((entry) => entry.isIntersecting));
      },
      {
        root: stripRootRef.current ?? null,
        rootMargin: '40px',
        threshold: 0.05,
      }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [stripRootRef]);

  useEffect(() => {
    if (iframeLoaded) {
      onSettled();
    }
  }, [iframeLoaded, onSettled]);

  const shouldShowWebsiteFrame =
    !coverImage && !isDirectMp4 && !isVideoEmbed && isStripOnScreen && isVisibleInStrip && canLoad;

  // Target 960x600 desktop scaled to 220x137 (~0.229 scale)
  const scale = 220 / 960;

  return (
    <div className="group flex w-[200px] sm:w-[220px] shrink-0 flex-col overflow-hidden rounded-lg border border-zinc-800/90 bg-zinc-900/80 transition-colors hover:border-zinc-600">
      <div
        ref={viewportRef}
        onClick={() => onExpand(project)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onExpand(project);
          }
        }}
        className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden bg-zinc-950 text-left"
        title={`Visualizar ${project.title}`}
      >
        {coverImage && !imgFailed ? (
          <>
            <img
              src={coverImage}
              alt={project.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            {isVideoEmbed && (
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-zinc-950/75 text-white">
                  <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                </span>
              </span>
            )}
          </>
        ) : isDirectMp4 ? (
          <div className="relative h-full w-full bg-zinc-950">
            <video
              src={isVisibleInStrip && canLoad ? `${parsedVideo.src}#t=0.1` : undefined}
              muted
              playsInline
              preload="metadata"
              className="pointer-events-none h-full w-full object-cover"
            />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-zinc-950/75 text-white">
                <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
              </span>
            </span>
          </div>
        ) : shouldShowWebsiteFrame ? (
          <div className="relative h-full w-full overflow-hidden bg-zinc-950">
            {!iframeLoaded && (
              <div className="pointer-events-none absolute top-1.5 right-1.5 z-10 inline-flex items-center gap-1 rounded bg-zinc-950/85 px-1.5 py-0.5 text-[9px] text-zinc-300">
                <Loader2 className="h-2.5 w-2.5 animate-spin text-emerald-400" />
              </div>
            )}
            <div
              inert
              style={{
                width: '960px',
                height: '600px',
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
              }}
              className="pointer-events-none bg-zinc-950"
            >
              <iframe
                src={safeUrl}
                title={project.title}
                tabIndex={-1}
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin"
                onLoad={() => setIframeLoaded(true)}
                className="h-full w-full border-0 bg-transparent"
              />
            </div>
          </div>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.14),_transparent_65%),linear-gradient(to_bottom_right,_#18181b,_#09090b)] px-2.5 text-center">
            {isVideoEmbed ? (
              <Play className="mb-1 h-4 w-4 text-emerald-400" />
            ) : (
              <Globe className="mb-1 h-4 w-4 text-emerald-400/80" />
            )}
            <span className="w-full truncate font-mono text-[10px] text-zinc-400">
              {displayHost}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-1.5 border-t border-zinc-800/80 px-2.5 py-1.5">
        <button
          type="button"
          onClick={() => onExpand(project)}
          className="min-w-0 flex-1 text-left"
        >
          <p className="truncate font-display text-[11px] font-semibold text-zinc-100 group-hover:text-emerald-300 transition-colors">
            {project.title}
          </p>
        </button>

        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Abrir ${project.title}`}
          aria-label={`Abrir ${project.title} em nova aba`}
          className="shrink-0 text-zinc-500 transition-colors hover:text-emerald-400"
        >
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
};

export const MiniProjectMarquee: React.FC<MiniProjectMarqueeProps> = ({
  projects,
  onExpandProject,
  reverse = false,
  paused = false,
  initialDelayMs = 600,
  onHoverChange,
}) => {
  const stripRef = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(initialDelayMs === 0);
  const [isStripOnScreen, setIsStripOnScreen] = useState(false);
  const [loadSlot, setLoadSlot] = useState(0);

  useEffect(() => {
    const el = stripRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsStripOnScreen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        setIsStripOnScreen(entries.some((entry) => entry.isIntersecting));
      },
      { root: null, rootMargin: '80px', threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const visibleProjects = useMemo(
    () =>
      projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [projects]
  );

  const trackItems = useMemo(() => {
    if (visibleProjects.length === 0) return [];
    const minItems = 7;
    const repeated: ProjectItem[] = [];
    while (repeated.length < minItems) {
      repeated.push(...visibleProjects);
    }
    return repeated;
  }, [visibleProjects]);

  useEffect(() => {
    if (initialDelayMs <= 0) {
      setStarted(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setStarted(true);
    }, initialDelayMs);
    return () => window.clearTimeout(timer);
  }, [initialDelayMs]);

  useEffect(() => {
    setLoadSlot(0);
  }, [trackItems.length]);

  useEffect(() => {
    if (!started || paused || !isStripOnScreen) return;
    const maxSlots = trackItems.length * 2 - 1;
    if (loadSlot >= maxSlots) return;
    const timer = window.setTimeout(() => {
      setLoadSlot((prev) => Math.min(maxSlots, prev + 1));
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [started, paused, isStripOnScreen, loadSlot, trackItems.length]);

  const advanceSlot = useCallback((idx: number) => {
    setLoadSlot((prev) => (prev <= idx ? idx + 1 : prev));
  }, []);

  if (trackItems.length === 0) return null;

  const durationSeconds = Math.max(105, trackItems.length * 14);

  return (
    <div
      ref={stripRef}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      className={`marquee-container relative overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-900/40 py-2.5 ${
        paused ? 'is-paused' : ''
      }`}
    >
      <div
        className="animate-horizontal-marquee flex w-max"
        style={{
          ['--marquee-duration' as string]: `${durationSeconds}s`,
          animationDuration: `${durationSeconds}s`,
          animationDirection: reverse ? 'reverse' : 'normal',
        }}
      >
        <div className="flex gap-3 pr-3">
          {trackItems.map((item, idx) => (
            <MiniCard
              key={`mini-a-${item.id}-${idx}`}
              project={item}
              onExpand={onExpandProject}
              stripRootRef={stripRef}
              isStripOnScreen={isStripOnScreen}
              canLoad={started && idx <= loadSlot}
              onSettled={() => advanceSlot(idx)}
            />
          ))}
        </div>
        <div className="flex gap-3 pr-3" aria-hidden="true">
          {trackItems.map((item, idx) => {
            const slotIdx = idx + trackItems.length;
            return (
              <MiniCard
                key={`mini-b-${item.id}-${idx}`}
                project={item}
                onExpand={onExpandProject}
                stripRootRef={stripRef}
                isStripOnScreen={isStripOnScreen}
                canLoad={started && slotIdx <= loadSlot}
                onSettled={() => advanceSlot(slotIdx)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
