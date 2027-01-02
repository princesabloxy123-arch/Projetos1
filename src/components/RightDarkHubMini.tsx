import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  Maximize2,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { resolveProjectBookEntry } from '../data/projectBookData';
import type { ProjectItem } from '../types';
import { getYoutubeVideoId, isSafeHttpOrRelativeUrl } from '../utils/video';

interface RightDarkHubMiniProps {
  projects: ProjectItem[];
  viewerPaused?: boolean;
  onExpandProject: (project: ProjectItem) => void;
}

function getHostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/^https?:\/\//, '').split('/')[0] || 'projeto';
  }
}

const FLASH_INTERVAL_MS = 3000;

export const RightDarkHubMini: React.FC<RightDarkHubMiniProps> = ({
  projects,
  viewerPaused = false,
  onExpandProject,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [flashTick, setFlashTick] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  const visibleProjects = useMemo(
    () =>
      projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [projects]
  );

  const total = visibleProjects.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;
  const activeProject = total > 0 ? visibleProjects[safeIndex] : null;

  useEffect(() => {
    const onVisibilityChange = () => setIsTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    setImgFailed(false);
  }, [activeProject?.id]);

  useEffect(() => {
    if (collapsed || viewerPaused || !isTabVisible || total <= 1) return;
    const timerId = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
      setFlashTick((prev) => prev + 1);
    }, FLASH_INTERVAL_MS);
    return () => window.clearInterval(timerId);
  }, [collapsed, viewerPaused, isTabVisible, total]);

  const handleStep = (delta: number) => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev + delta + total) % total);
    setFlashTick((prev) => prev + 1);
  };

  if (!activeProject) {
    return null;
  }

  const safeUrl = isSafeHttpOrRelativeUrl(activeProject.url)
    ? activeProject.url
    : '';
  const youtubeId = safeUrl ? getYoutubeVideoId(safeUrl) : null;
  const bookEntry = resolveProjectBookEntry(activeProject);
  const coverSrc = (
    activeProject.thumbnailUrl ||
    (youtubeId
      ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`
      : '') ||
    bookEntry.image ||
    ''
  ).trim();
  const hostLabel = getHostLabel(activeProject.url);

  if (collapsed) {
    return (
      <aside
        aria-label="Atalho flutuante Flash de Projetos"
        className="fixed right-1.5 sm:right-3 top-[172px] sm:top-[160px] z-40"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label={`Abrir Flash com os ${total} projetos`}
          title={`Abrir Flash (${total} projetos)`}
          className="relative flex flex-col items-center gap-1 rounded-xl border border-amber-300/80 bg-white px-2 py-2 text-zinc-800 shadow-lg transition-colors hover:border-amber-500 hover:bg-amber-50"
        >
          <span
            aria-hidden="true"
            className="absolute -left-1 -top-1 flex h-3 w-3 items-center justify-center"
          >
            <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400/50" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
          </span>
          <Bell className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          <span className="text-[9px] font-bold tracking-tight text-zinc-900">
            Flash
          </span>
          <span className="font-mono text-[8px] font-semibold tabular-nums text-amber-700">
            {total}
          </span>
          <ChevronLeft className="h-3 w-3 text-zinc-500" aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label={`Prévia Flash dos ${total} projetos`}
      className="fixed right-1.5 sm:right-3 top-[172px] sm:top-[160px] z-40 w-[160px] sm:w-[184px] overflow-hidden rounded-2xl border border-amber-300/80 bg-white shadow-[0_10px_28px_rgba(15,23,42,0.14)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-1 border-b border-amber-200/70 bg-gradient-to-r from-amber-50/90 via-white to-amber-50/70 px-2 py-1">
        <div className="flex min-w-0 items-center gap-1">
          <span
            aria-hidden="true"
            className="relative inline-flex h-2.5 w-2.5 shrink-0 items-center justify-center"
          >
            <span className="absolute inset-0 rounded-full bg-amber-400/50" />
            <span className="relative h-1.5 w-1.5 rounded-full bg-amber-500" />
          </span>
          <span className="truncate font-display text-[10px] font-bold text-zinc-900">
            Flash
          </span>
          <span className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[8px] font-bold tabular-nums text-amber-800 whitespace-nowrap shrink-0">
            {safeIndex + 1}/{total}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Minimizar prévia flutuante"
          title="Minimizar"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Fixed Flash Project Preview (cycles every 3s, no zoom) */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
        <div
          key={`card-${activeProject.id}-${flashTick}`}
          className="animate-flash-card relative h-full w-full"
        >
          {coverSrc && !imgFailed ? (
            <img
              src={coverSrc}
              alt={activeProject.title}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-sky-900 via-cyan-950 to-zinc-950 px-2 text-center">
              <Globe className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              <span className="mt-1 line-clamp-2 text-[9px] font-semibold text-white">
                {activeProject.title}
              </span>
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2 pb-1.5 pt-5 pr-8"
          >
            <p className="truncate text-[10px] font-bold leading-tight text-white">
              {activeProject.title}
            </p>
            <p className="truncate text-[8px] font-medium leading-tight text-amber-200/95">
              {activeProject.category || 'Projeto'}
            </p>
          </div>
        </div>

        {/* Subtle flash shutter veil on every 3s transition */}
        <div
          key={`flash-${flashTick}`}
          aria-hidden="true"
          className="animate-flash-shutter pointer-events-none absolute inset-0 z-20 bg-white opacity-0"
        />

        {/* Click Overlay to Expand Fullscreen Preview */}
        <button
          type="button"
          onClick={() => onExpandProject(activeProject)}
          aria-label={`Abrir prévia ampliada de ${activeProject.title}`}
          title={`Abrir ${activeProject.title} maior`}
          className="absolute inset-0 z-30 flex items-end justify-end p-1.5 transition-colors hover:bg-black/15"
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-white/50 bg-black/70 text-white">
            <Maximize2 className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Compact Action Footer with Manual Prev/Next */}
      <div className="flex items-center justify-between gap-1 border-t border-zinc-200/80 bg-white px-2 py-1">
        <button
          type="button"
          onClick={() => onExpandProject(activeProject)}
          className="min-w-0 truncate text-left text-[9.5px] font-semibold text-zinc-700 transition-colors hover:text-amber-700"
          title={`${activeProject.title} — ${hostLabel}`}
        >
          {hostLabel}
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Projeto anterior"
            title="Anterior"
            className="inline-flex h-5 w-5 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
          >
            <ChevronLeft className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Próximo projeto"
            title="Próximo"
            className="inline-flex h-5 w-5 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
          >
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </button>

          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Abrir ${activeProject.title} em nova aba`}
              title="Abrir site"
              className="ml-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-700"
            >
              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </aside>
  );
};
