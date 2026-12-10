import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Film,
  Maximize2,
  MessageCircle,
  Play,
  Plus,
  Upload,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PortfolioConfig, ProjectItem } from '../types';
import { trackAnalyticsEvent } from '../utils/analytics';
import { buildWhatsappHref, parseVideoSource } from '../utils/video';
import { VercelPreviewCard } from './VercelPreviewCard';

interface CenterPresentationProps {
  config: PortfolioConfig;
  viewerPaused?: boolean;
  onOpenAdminProjects: () => void;
  onOpenAdminVideo: () => void;
  onExpandProject: (project: ProjectItem) => void;
  onOpenFlash?: (project: ProjectItem) => void;
}

export const CenterPresentation: React.FC<CenterPresentationProps> = ({
  config,
  viewerPaused = false,
  onOpenAdminProjects,
  onOpenAdminVideo,
  onExpandProject,
  onOpenFlash,
}) => {
  const [copied, setCopied] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const whatsappHref = buildWhatsappHref(config.whatsappNumber, config.whatsappMessage);
  const parsedVideo = useMemo(() => parseVideoSource(config.videoUrl), [config.videoUrl]);
  const hasVideo = parsedVideo.kind !== 'none';
  const [posterFailed, setPosterFailed] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setPosterFailed(false);
  }, [config.videoPoster]);

  useEffect(() => {
    setVideoEnded(false);
  }, [parsedVideo.src]);

  useEffect(() => {
    if (viewerPaused && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
  }, [viewerPaused]);

  const handleReplayVideo = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    setVideoEnded(false);
    void trackAnalyticsEvent('video_play', config.videoTitle || 'Vídeo de Apresentação');
    void video.play().catch(() => {
      // Ignore play rejection if browser blocks programmatic play
    });
  };

  const visibleProjects = useMemo(
    () =>
      config.projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [config.projects]
  );

  const keepAlive = visibleProjects.length <= 24;

  const updateScrollArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(maxScroll - el.scrollLeft > 8);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollArrows();

    const ro = new ResizeObserver(updateScrollArrows);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateScrollArrows, visibleProjects.length]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const el = scrollRef.current;
      if (!el || !dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.startX;
      if (Math.abs(dx) > 6) {
        dragRef.current.moved = true;
      }
      el.scrollLeft = dragRef.current.startScrollLeft - dx;
    };

    const handleMouseUp = () => {
      dragRef.current.active = false;
      setIsDragging(false);
      window.setTimeout(() => {
        dragRef.current.moved = false;
      }, 60);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;

    const el = scrollRef.current;
    if (!el) return;

    dragRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const scrollByDirection = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(320, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: direction === 'right' ? step : -step,
      behavior: 'smooth',
    });
  };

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
      className="flex flex-col gap-6 rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-5 sm:p-7"
    >
      {/* Split Header: Heading Left + Video / Upload Tab Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        {/* Left: Apresentação, Meus Projetos & Raimundo Netto */}
        <div className="space-y-2 text-left lg:col-span-7">
          {config.topKicker && (
            <p className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-emerald-400">
              {config.topKicker}
            </p>
          )}
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white [text-wrap:balance]">
            {config.topTitle}
          </h1>
          {config.topDescription && (
            <p className="max-w-prose text-xl sm:text-3xl font-semibold tracking-tight text-zinc-200">
              {config.topDescription}
            </p>
          )}
        </div>

        {/* Right: Video Showcase & Post Video Tab */}
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800/90 bg-zinc-900/80 px-3.5 py-2">
              <span className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-zinc-100">
                <Film className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">
                  {config.videoTitle || 'Vídeo de Apresentação'}
                </span>
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                {hasVideo && (
                  <button
                    type="button"
                    onClick={() =>
                      onExpandProject({
                        id: '__center-presentation-video',
                        title: config.videoTitle || 'Vídeo de Apresentação',
                        url: config.videoUrl,
                        side: 'right',
                        category: 'Vídeo',
                        description: config.topDescription || '',
                        thumbnailUrl: config.videoPoster,
                        previewMode: 'live',
                        visible: true,
                        order: 0,
                      })
                    }
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-700 bg-zinc-950 text-zinc-200 transition-colors hover:border-emerald-500/50 hover:text-white"
                    title="Ampliar vídeo"
                    aria-label="Ampliar vídeo"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenAdminVideo}
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition-colors hover:border-emerald-400 hover:bg-emerald-600 hover:text-white whitespace-nowrap"
                >
                  <Upload className="h-3 w-3 shrink-0" />
                  <span>{hasVideo ? 'Trocar vídeo' : 'Postar vídeo'}</span>
                </button>
              </div>
            </div>

            <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
              {hasVideo ? (
                parsedVideo.kind === 'direct' ? (
                  <>
                    <video
                      ref={videoRef}
                      key={parsedVideo.src}
                      src={parsedVideo.src}
                      controls
                      autoPlay
                      muted
                      playsInline
                      preload="auto"
                      onEnded={() => setVideoEnded(true)}
                      onPlay={() => setVideoEnded(false)}
                      className="h-full w-full bg-black object-contain"
                    />
                    {videoEnded && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45">
                        <button
                          type="button"
                          onClick={handleReplayVideo}
                          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-zinc-950/90 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-sm transition-transform hover:scale-105 hover:border-emerald-400 hover:bg-emerald-600"
                          aria-label="Assistir vídeo novamente"
                        >
                          <Play className="h-4 w-4 fill-current text-emerald-400" />
                          <span>Assistir novamente</span>
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <iframe
                    src={parsedVideo.src}
                    title={config.videoTitle || 'Vídeo de apresentação'}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                )
              ) : (
                <>
                  {!posterFailed && config.videoPoster ? (
                    <img
                      src={config.videoPoster}
                      alt={config.videoTitle || 'Espaço reservado para vídeo de apresentação'}
                      referrerPolicy="no-referrer"
                      onError={() => setPosterFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900">
                      <Film className="h-10 w-10 text-emerald-400/60" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-4 text-center">
                    <button
                      type="button"
                      onClick={onOpenAdminVideo}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xl transition-colors hover:bg-emerald-500 whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5 shrink-0" />
                      <span>Postar meu vídeo aqui</span>
                    </button>
                    <p className="text-[11px] text-zinc-300">
                      Envie do aparelho ou cole o link do vídeo
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Manual Pull Showcase in the Center */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
            {canScrollLeft && canScrollRight ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Puxe para os lados para ver mais projetos</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            ) : canScrollRight ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span>Puxe para este lado para ver os próximos projetos</span>
                <ArrowRight className="h-4 w-4 animate-pulse" />
              </span>
            ) : canScrollLeft ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <ArrowLeft className="h-4 w-4 animate-pulse" />
                <span>Puxe para este lado para voltar aos projetos</span>
              </span>
            ) : (
              <span className="text-zinc-500">
                {visibleProjects.length}{' '}
                {visibleProjects.length === 1 ? 'projeto' : 'projetos'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {visibleProjects.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => scrollByDirection('left')}
                  disabled={!canScrollLeft}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white disabled:opacity-30 disabled:pointer-events-none"
                  title="Ver projetos à esquerda"
                  aria-label="Ver projetos à esquerda"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByDirection('right')}
                  disabled={!canScrollRight}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white disabled:opacity-30 disabled:pointer-events-none"
                  title="Ver projetos à direita"
                  aria-label="Ver projetos à direita"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {onOpenFlash && visibleProjects.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenFlash(visibleProjects[0])}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-2.5 text-xs font-medium text-emerald-300 transition-colors hover:border-emerald-400 hover:text-white whitespace-nowrap shrink-0"
                title="Assistir apresentação Flash Cinema com música de suspense"
              >
                <Film className="h-3.5 w-3.5" />
                <span>Flash Cinema</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAdminProjects}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white"
              title="Entrar com senha para postar ou editar projetos"
              aria-label="Entrar com senha para postar ou editar projetos"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {visibleProjects.length > 0 ? (
          <div className="relative rounded-xl border border-zinc-800/80 bg-zinc-950/40 py-4">
            {/* Floating Left Directional Arrow */}
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollByDirection('left')}
                aria-label="Puxar projetos para a esquerda"
                title="Puxar projetos para a esquerda"
                className="absolute left-2 sm:left-3 top-1/2 z-30 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-emerald-400/40 bg-zinc-950/90 text-emerald-300 shadow-xl backdrop-blur-sm transition-transform hover:scale-105 hover:border-emerald-400 hover:text-white"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            {/* Floating Right Directional Arrow */}
            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollByDirection('right')}
                aria-label="Puxar projetos para a direita"
                title="Puxar projetos para a direita"
                className="absolute right-2 sm:right-3 top-1/2 z-30 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-emerald-400/40 bg-zinc-950/90 text-emerald-300 shadow-xl backdrop-blur-sm transition-transform hover:scale-105 hover:border-emerald-400 hover:text-white"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}

            <div
              ref={scrollRef}
              onScroll={updateScrollArrows}
              onMouseDown={handleMouseDown}
              onClickCapture={handleClickCapture}
              onDragStart={(e) => e.preventDefault()}
              className={`showcase-scroll flex gap-6 overflow-x-auto px-4 sm:px-6 select-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              {visibleProjects.map((item, idx) => (
                <div
                  key={`center-${item.id}`}
                  className="w-[340px] sm:w-[540px] md:w-[700px] lg:w-[820px] shrink-0"
                >
                  <VercelPreviewCard
                    project={item}
                    onExpand={onExpandProject}
                    onOpenFlash={onOpenFlash}
                    lazyMount={idx >= 12}
                    keepAlive={keepAlive}
                    canAutoLoad
                    viewerRootRef={scrollRef}
                    viewerPaused={viewerPaused}
                  />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-7 text-center">
            <p className="text-sm text-zinc-400">Nenhum link postado ainda</p>
            <button
              type="button"
              onClick={onOpenAdminProjects}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white"
            >
              Postar link
            </button>
          </div>
        )}
      </div>

      {/* Bottom Description */}
      {(config.bottomTitle || config.bottomDescription) && (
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
      )}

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
              onClick={() => void trackAnalyticsEvent('whatsapp_click', 'WhatsApp Principal')}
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
