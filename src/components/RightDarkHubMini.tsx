import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
} from 'lucide-react';
import React, { useState } from 'react';
import type { ProjectItem } from '../types';

interface RightDarkHubMiniProps {
  onExpandProject: (project: ProjectItem) => void;
}

const DARKHUB_URL = 'https://darkhub-hub.web.app/';

const DARKHUB_PROJECT: ProjectItem = {
  id: 'darkhub-featured-mini',
  title: 'DarkHub',
  url: DARKHUB_URL,
  side: 'right',
  category: 'Hub / Plataforma',
  description: 'Visualização ao vivo da plataforma DarkHub.',
  thumbnailUrl: '',
  previewMode: 'live',
  visible: true,
  order: 99,
};

export const RightDarkHubMini: React.FC<RightDarkHubMiniProps> = ({
  onExpandProject,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  if (collapsed) {
    return (
      <aside
        aria-label="Atalho flutuante DarkHub"
        className="fixed right-2 sm:right-3 top-28 sm:top-32 z-40"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Abrir miniatura do site DarkHub"
          title="Abrir DarkHub"
          className="relative flex flex-col items-center gap-1 rounded-xl border border-amber-300/80 bg-white/95 px-2 py-2 text-zinc-800 shadow-lg backdrop-blur-sm transition-colors hover:border-amber-500 hover:bg-amber-50/80"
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
      aria-label="Prévia flutuante do site DarkHub"
      className="fixed right-2 sm:right-3 top-28 sm:top-32 z-40 w-[184px] sm:w-[214px] overflow-hidden rounded-2xl border border-amber-300/80 bg-white/95 shadow-[0_12px_32px_rgba(15,23,42,0.16)] backdrop-blur-md"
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
            DarkHub
          </span>
          <span className="rounded bg-amber-100 px-1 py-0.5 text-[7.5px] font-semibold uppercase tracking-wide text-amber-800 whitespace-nowrap shrink-0">
            Novidade <strong className="font-extrabold">2027</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Minimizar prévia DarkHub"
          title="Minimizar"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Live Miniature Site Preview with Slow Breathing Zoom In/Out */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
        <div className="h-full w-full origin-center animate-darkhub-zoom">
          <iframe
            src={DARKHUB_URL}
            title="Prévia em miniatura de DarkHub"
            loading="lazy"
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            onLoad={() => setIframeLoaded(true)}
            className="pointer-events-none h-[800px] w-[1280px] origin-top-left border-0 bg-zinc-950 scale-[0.144] sm:scale-[0.167]"
          />
        </div>

        {!iframeLoaded && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 px-2 text-center">
            <Bell className="h-4 w-4 text-amber-400 animate-darkhub-notify" aria-hidden="true" />
            <span className="mt-1 text-[9.5px] font-medium text-zinc-200">
              darkhub-hub.web.app
            </span>
          </div>
        )}

        {/* Click Overlay to Expand Fullscreen Preview */}
        <button
          type="button"
          onClick={() => onExpandProject(DARKHUB_PROJECT)}
          aria-label="Abrir prévia ampliada do site DarkHub"
          title="Abrir DarkHub maior"
          className="group/dh absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/40 via-transparent to-transparent p-1.5 transition-colors hover:from-black/55"
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-white/50 bg-black/55 text-white backdrop-blur-sm transition-transform group-hover/dh:scale-110">
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Compact Action Footer */}
      <div className="flex items-center justify-between gap-1 border-t border-zinc-200/80 bg-white px-2 py-1.5">
        <button
          type="button"
          onClick={() => onExpandProject(DARKHUB_PROJECT)}
          className="truncate text-[9.5px] font-semibold text-zinc-700 transition-colors hover:text-amber-700"
        >
          darkhub-hub.web.app
        </button>

        <a
          href={DARKHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir DarkHub em nova aba"
          title="Abrir site"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-700"
        >
          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
};
