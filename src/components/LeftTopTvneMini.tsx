import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Tv,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { ProjectItem } from '../types';

interface LeftTopTvneMiniProps {
  onExpandProject: (project: ProjectItem) => void;
}

const TVNE_URL = 'https://tvne-fa87e.web.app/';
const TVNE_HOST = 'tvne-fa87e.web.app';

const TVNE_PROJECT: ProjectItem = {
  id: 'tvne-featured-fixed-mini',
  title: 'TVNE',
  url: TVNE_URL,
  side: 'left',
  category: 'TV / Ao Vivo',
  description: 'Visualização ao vivo do site TVNE.',
  thumbnailUrl: '',
  previewMode: 'live',
  visible: true,
  order: 102,
};

export const LeftTopTvneMini: React.FC<LeftTopTvneMiniProps> = ({
  onExpandProject,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  useEffect(() => {
    if (iframeLoaded) return;
    const fallback = window.setTimeout(() => setIframeLoaded(true), 2200);
    return () => window.clearTimeout(fallback);
  }, [iframeLoaded]);

  if (collapsed) {
    return (
      <aside
        aria-label="Atalho fixo TVNE"
        className="pointer-events-auto shrink-0"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Abrir prévia fixa do site TVNE"
          title="Abrir TVNE"
          className="flex items-center gap-1 rounded-xl border border-emerald-300/80 bg-white px-2 py-1.5 text-zinc-800 shadow-lg transition-colors hover:border-emerald-500 hover:bg-emerald-50"
        >
          <Tv className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
          <span className="text-[10px] font-bold text-zinc-900">TVNE</span>
          <ChevronRight className="h-3 w-3 text-zinc-500 shrink-0" aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Prévia fixa do site TVNE no topo esquerdo"
      className="pointer-events-auto shrink-0 w-[160px] sm:w-[184px] overflow-hidden rounded-2xl border border-emerald-300/80 bg-white shadow-[0_10px_28px_rgba(15,23,42,0.14)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-1 border-b border-emerald-200/70 bg-gradient-to-r from-emerald-50/90 via-white to-emerald-50/60 px-2 py-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <Tv className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
          <span className="truncate font-display text-[10px] font-bold text-zinc-900">
            TVNE
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Minimizar prévia TVNE"
          title="Minimizar"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Fixed Live Miniature Preview */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
        <iframe
          src={TVNE_URL}
          title="Prévia em miniatura de TVNE"
          allow="autoplay; fullscreen"
          referrerPolicy="no-referrer-when-downgrade"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation"
          onLoad={() => setIframeLoaded(true)}
          className="pointer-events-none absolute left-0 top-0 h-[800px] w-[1280px] origin-top-left border-0 bg-zinc-950 [transform:scale(0.125)] sm:[transform:scale(0.14375)]"
        />

        {!iframeLoaded && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 px-2 text-center">
            <Tv className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <span className="mt-1 truncate text-[9px] font-medium text-zinc-200">
              {TVNE_HOST}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => onExpandProject(TVNE_PROJECT)}
          aria-label="Abrir prévia ampliada do site TVNE"
          title="Abrir TVNE maior"
          className="absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/40 via-transparent to-transparent p-1.5 transition-colors hover:from-black/55"
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-white/50 bg-black/70 text-white">
            <Maximize2 className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Visible Fixed Link Footer */}
      <div className="flex items-center justify-between gap-1 border-t border-zinc-200/80 bg-white px-2 py-1">
        <a
          href={TVNE_URL}
          target="_blank"
          rel="noopener noreferrer"
          title={TVNE_URL}
          className="min-w-0 truncate text-[9.5px] font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
        >
          {TVNE_HOST}
        </a>

        <a
          href={TVNE_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir TVNE em nova aba"
          title="Abrir site"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
        >
          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
};
