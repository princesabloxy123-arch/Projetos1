import { Check, Copy, MessageCircle, Plus } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { PortfolioConfig, ProjectItem } from '../types';
import { buildWhatsappHref, parseVideoSource } from '../utils/video';
import { SideMiniCard } from './ProjectColumn';

interface CenterPresentationProps {
  config: PortfolioConfig;
  onOpenAdminVideo: () => void;
  onOpenAdminProjects: () => void;
  onExpandProject: (project: ProjectItem) => void;
}

export const CenterPresentation: React.FC<CenterPresentationProps> = ({
  config,
  onOpenAdminVideo,
  onOpenAdminProjects,
  onExpandProject,
}) => {
  const [copied, setCopied] = useState(false);
  const parsedVideo = parseVideoSource(config.videoUrl);
  const whatsappHref = buildWhatsappHref(config.whatsappNumber, config.whatsappMessage);

  const visibleProjects = useMemo(
    () =>
      config.projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [config.projects]
  );

  const marqueeItems = useMemo(() => {
    if (visibleProjects.length === 0) return [];
    if (visibleProjects.length === 1) {
      return [...visibleProjects, ...visibleProjects, ...visibleProjects, ...visibleProjects];
    }
    if (visibleProjects.length === 2) {
      return [...visibleProjects, ...visibleProjects, ...visibleProjects];
    }
    if (visibleProjects.length === 3) {
      return [...visibleProjects, ...visibleProjects];
    }
    return visibleProjects;
  }, [visibleProjects]);

  const durationSeconds = Math.max(45, marqueeItems.length * 14);

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(config.whatsappDisplay || config.whatsappNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      id="apresentacao"
      className="flex flex-col gap-6 rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-5 sm:p-6"
    >
      {/* Top Description (Descrição em Cima) */}
      <div className="space-y-2.5 text-center">
        {config.topKicker && (
          <p className="text-xs font-medium tracking-wide text-emerald-400">
            {config.topKicker}
          </p>
        )}
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
          {config.topTitle}
        </h1>
        {config.topDescription && (
          <p className="mx-auto max-w-prose text-sm sm:text-[15px] leading-relaxed text-zinc-300">
            {config.topDescription}
          </p>
        )}
      </div>

      {/* Central Presentation Video */}
      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
        {parsedVideo.kind !== 'none' && (
          <div className="flex items-center justify-between gap-2 border-b border-zinc-800/90 bg-zinc-950 px-3.5 py-2">
            <span className="truncate text-xs font-medium text-zinc-300">
              {config.videoTitle || 'Vídeo de Apresentação'}
            </span>
            <button
              type="button"
              onClick={onOpenAdminVideo}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white shrink-0"
              title="Alterar vídeo"
              aria-label="Alterar vídeo"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="relative aspect-video w-full bg-zinc-950">
          {parsedVideo.kind === 'youtube' || parsedVideo.kind === 'vimeo' ? (
            <iframe
              src={parsedVideo.src}
              title={config.videoTitle || 'Vídeo de apresentação dos projetos'}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          ) : parsedVideo.kind === 'direct' ? (
            <video
              key={parsedVideo.src}
              src={parsedVideo.src}
              poster={config.videoPoster || undefined}
              controls
              playsInline
              preload="metadata"
              className="h-full w-full bg-black object-contain"
            />
          ) : (
            <div className="relative h-full w-full overflow-hidden">
              {config.videoPoster ? (
                <img
                  src={config.videoPoster}
                  alt="Capa da apresentação em vídeo"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-zinc-900" />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/25" />
              <button
                type="button"
                onClick={onOpenAdminVideo}
                className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-950/85 text-zinc-200 backdrop-blur-sm transition-colors hover:border-zinc-500 hover:text-white"
                title="Inserir vídeo central"
                aria-label="Inserir vídeo central"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Single Moving Projects Rail in the Center */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-xs font-medium text-zinc-400">
            Projetos em destaque
          </span>
          <button
            type="button"
            onClick={onOpenAdminProjects}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white"
            title="Adicionar projeto ou link"
            aria-label="Adicionar projeto ou link"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {marqueeItems.length > 0 ? (
          <div className="marquee-container relative overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-950/70 py-2.5">
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[#09090B] to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[#09090B] to-transparent" />

            <div
              className="animate-horizontal-marquee flex w-max"
              style={{ ['--marquee-duration' as string]: `${durationSeconds}s` }}
            >
              <div className="flex gap-3 pr-3">
                {marqueeItems.map((item, idx) => (
                  <div key={`center-a-${item.id}-${idx}`} className="w-[210px] sm:w-[240px] shrink-0">
                    <SideMiniCard item={item} onExpand={onExpandProject} />
                  </div>
                ))}
              </div>
              <div className="flex gap-3 pr-3" aria-hidden="true">
                {marqueeItems.map((item, idx) => (
                  <div key={`center-b-${item.id}-${idx}`} className="w-[210px] sm:w-[240px] shrink-0">
                    <SideMiniCard item={item} onExpand={onExpandProject} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-5 text-center">
            <p className="text-xs text-zinc-400">Nenhum link postado ainda</p>
            <button
              type="button"
              onClick={onOpenAdminProjects}
              className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-white"
            >
              Postar link
            </button>
          </div>
        )}
      </div>

      {/* Bottom Description (Descrição em Baixo) */}
      <div className="space-y-2 border-t border-zinc-800/80 pt-5 text-center">
        {config.bottomTitle && (
          <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
            {config.bottomTitle}
          </h2>
        )}
        {config.bottomDescription && (
          <p className="mx-auto max-w-prose text-sm leading-relaxed text-zinc-300 whitespace-pre-line">
            {config.bottomDescription}
          </p>
        )}
      </div>

      {/* WhatsApp Direct Contact Block */}
      <div
        id="contato"
        className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-4 sm:p-5"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <div>
            <p className="font-display text-sm font-semibold text-white">
              Gostou dos projetos apresentados?
            </p>
            <p className="mt-0.5 text-xs text-zinc-300">
              Chame diretamente no nosso WhatsApp{' '}
              <span className="font-mono font-medium text-emerald-300 tabular-nums">
                {config.whatsappDisplay}
              </span>
            </p>
          </div>

          <div className="flex w-full flex-col sm:flex-row items-center justify-center gap-2.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{config.whatsappCtaLabel || 'Falar no WhatsApp'}</span>
            </a>

            <button
              type="button"
              onClick={handleCopyNumber}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Número copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span className="tabular-nums">{config.whatsappDisplay}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
