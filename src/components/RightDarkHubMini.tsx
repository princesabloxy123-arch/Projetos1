import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { ProjectItem } from '../types';

interface RightDarkHubMiniProps {
  onExpandProject: (project: ProjectItem) => void;
}

interface FeaturedMiniSite {
  project: ProjectItem;
  hostLabel: string;
}

const FEATURED_SITES: FeaturedMiniSite[] = [
  {
    hostLabel: 'darkhub-hub.web.app',
    project: {
      id: 'darkhub-featured-mini',
      title: 'DarkHub',
      url: 'https://darkhub-hub.web.app/',
      side: 'right',
      category: 'Hub / Plataforma',
      description: 'Visualização ao vivo da plataforma DarkHub.',
      thumbnailUrl: '',
      previewMode: 'live',
      visible: true,
      order: 99,
    },
  },
  {
    hostLabel: 'raipagamentos.nettoraimundo962.workers.dev',
    project: {
      id: 'raipagamentos-featured-mini',
      title: 'Rai Pagamentos',
      url: 'https://raipagamentos.nettoraimundo962.workers.dev/',
      side: 'right',
      category: 'Pagamentos',
      description: 'Visualização ao vivo da plataforma Rai Pagamentos.',
      thumbnailUrl: '',
      previewMode: 'live',
      visible: true,
      order: 100,
    },
  },
  {
    hostLabel: 'tvmundial.nettoraimundo962.workers.dev',
    project: {
      id: 'tvmundial-featured-mini',
      title: 'TV Mundial',
      url: 'https://tvmundial.nettoraimundo962.workers.dev/',
      side: 'right',
      category: 'TV / Streaming',
      description: 'Visualização ao vivo da plataforma TV Mundial.',
      thumbnailUrl: '',
      previewMode: 'live',
      visible: true,
      order: 101,
    },
  },
  {
    hostLabel: 'tvne-fa87e.web.app',
    project: {
      id: 'tvne-featured-mini',
      title: 'TVNE',
      url: 'https://tvne-fa87e.web.app/',
      side: 'right',
      category: 'TV / Ao Vivo',
      description: 'Visualização ao vivo do site TVNE.',
      thumbnailUrl: '',
      previewMode: 'live',
      visible: true,
      order: 102,
    },
  },
];

const SWITCH_INTERVAL_MS = 5000;

export const RightDarkHubMini: React.FC<RightDarkHubMiniProps> = ({
  onExpandProject,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  // Defer external iframes until after initial page paint so the site opens in <1s.
  // Only mount each external site once it becomes active, then keep it cached for smooth crossfades.
  const [iframeReady, setIframeReady] = useState(false);
  const [mountedIndices, setMountedIndices] = useState<number[]>([]);
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  useEffect(() => {
    const onVisibilityChange = () => setIsTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    let idleId: number | undefined;
    let timerId: number | undefined;
    const enable = () => {
      setIframeReady(true);
      setMountedIndices((prev) => (prev.includes(0) ? prev : [...prev, 0]));
    };

    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(enable, { timeout: 1400 });
    } else {
      timerId = window.setTimeout(enable, 1000);
    }

    return () => {
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  useEffect(() => {
    if (!iframeReady) return;
    setMountedIndices((prev) =>
      prev.includes(activeIndex) ? prev : [...prev, activeIndex]
    );
  }, [iframeReady, activeIndex]);

  useEffect(() => {
    if (collapsed || !isTabVisible) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % FEATURED_SITES.length);
    }, SWITCH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [collapsed, isTabVisible]);

  const activeSite = FEATURED_SITES[activeIndex];
  const isActiveLoaded = Boolean(loadedMap[activeSite.project.id]);

  if (collapsed) {
    return (
      <aside
        aria-label="Atalho flutuante DarkHub, Rai Pagamentos, TV Mundial e TVNE"
        className="fixed right-2 sm:right-3 top-28 sm:top-32 z-40"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Abrir miniatura de DarkHub, Rai Pagamentos, TV Mundial e TVNE"
          title="Abrir DarkHub / Rai Pagamentos / TV Mundial / TVNE"
          className="relative flex flex-col items-center gap-1 rounded-xl border border-amber-300/80 bg-white px-2 py-2 text-zinc-800 shadow-lg transition-colors hover:border-amber-500 hover:bg-amber-50"
        >
          <span
            aria-hidden="true"
            className="absolute -left-1 -top-1 flex h-3 w-3 items-center justify-center"
          >
            <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400/70 animate-darkhub-notify" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
          </span>
          <Bell className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          <span className="text-[9px] font-bold tracking-tight text-zinc-900">
            Hub
          </span>
          <ChevronLeft className="h-3 w-3 text-zinc-500" aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Prévia flutuante DarkHub, Rai Pagamentos, TV Mundial e TVNE"
      className="fixed right-2 sm:right-3 top-28 sm:top-32 z-40 w-[184px] sm:w-[214px] overflow-hidden rounded-2xl border border-amber-300/80 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.16)] [contain:layout_paint]"
    >
      {/* Slow Notification Header */}
      <div className="flex items-center justify-between gap-1 border-b border-amber-200/70 bg-gradient-to-r from-amber-50/90 via-white to-amber-50/70 px-2 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden="true"
            className="relative inline-flex h-3 w-3 shrink-0 items-center justify-center"
          >
            <span className="absolute inset-0 rounded-full bg-amber-400/75 animate-darkhub-notify" />
            <span className="relative h-1.5 w-1.5 rounded-full bg-amber-500" />
          </span>
          <span className="truncate font-display text-[10px] font-bold text-zinc-900">
            {activeSite.project.title}
          </span>
          <span className="rounded bg-amber-100 px-1 py-0.5 text-[7.5px] font-semibold uppercase tracking-wide text-amber-800 whitespace-nowrap shrink-0">
            Novidade <strong className="font-extrabold">2027</strong>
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

      {/* Live Miniature Site Preview Alternating Every 5s with Slow Zoom */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
        {FEATURED_SITES.map((site, idx) => {
          if (!mountedIndices.includes(idx)) return null;
          const isCurrent = idx === activeIndex;
          return (
            <div
              key={site.project.id}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${
                isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              <div
                className={`h-full w-full origin-center ${
                  isCurrent && isTabVisible ? 'animate-darkhub-zoom' : ''
                }`}
              >
                <iframe
                  src={site.project.url}
                  title={`Prévia em miniatura de ${site.project.title}`}
                  loading="lazy"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                  onLoad={() =>
                    setLoadedMap((prev) => ({
                      ...prev,
                      [site.project.id]: true,
                    }))
                  }
                  className="pointer-events-none h-[800px] w-[1280px] origin-top-left border-0 bg-zinc-950 scale-[0.144] sm:scale-[0.167]"
                />
              </div>
            </div>
          );
        })}

        {!isActiveLoaded && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 px-2 text-center">
            <Bell className="h-4 w-4 text-amber-400 animate-darkhub-notify" aria-hidden="true" />
            <span className="mt-1 max-w-full truncate text-[9.5px] font-medium text-zinc-200">
              {activeSite.hostLabel}
            </span>
          </div>
        )}

        {/* Click Overlay to Expand Fullscreen Preview */}
        <button
          type="button"
          onClick={() => onExpandProject(activeSite.project)}
          aria-label={`Abrir prévia ampliada de ${activeSite.project.title}`}
          title={`Abrir ${activeSite.project.title} maior`}
          className="group/dh absolute inset-0 z-30 flex items-end justify-end bg-gradient-to-t from-black/40 via-transparent to-transparent p-1.5 transition-colors hover:from-black/55"
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/50 bg-black/70 text-white transition-transform group-hover/dh:scale-110">
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Compact Action Footer with Switch Indicators */}
      <div className="flex items-center justify-between gap-1.5 border-t border-zinc-200/80 bg-white px-2 py-1.5">
        <button
          type="button"
          onClick={() => onExpandProject(activeSite.project)}
          className="min-w-0 truncate text-left text-[9.5px] font-semibold text-zinc-700 transition-colors hover:text-amber-700"
          title={activeSite.hostLabel}
        >
          {activeSite.hostLabel}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center gap-1 mr-0.5" aria-label="Alternar site">
            {FEATURED_SITES.map((site, idx) => (
              <button
                key={`dot-${site.project.id}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Mostrar ${site.project.title}`}
                aria-pressed={idx === activeIndex}
                className={`h-1.5 rounded-full transition-all ${
                  idx === activeIndex
                    ? 'w-3 bg-amber-500'
                    : 'w-1.5 bg-zinc-300 hover:bg-zinc-400'
                }`}
              />
            ))}
          </div>

          <a
            href={activeSite.project.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Abrir ${activeSite.project.title} em nova aba`}
            title="Abrir site"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-700"
          >
            <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </aside>
  );
};
