import {
  ChevronLeft,
  ChevronRight,
  Film,
  Lock,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { PortfolioConfig } from '../types';
import {
  getYoutubeVideoId,
  isSafeHttpOrRelativeUrl,
  parseVideoSource,
} from '../utils/video';

interface RightFloatingVideoWidgetProps {
  config: PortfolioConfig;
  hidden?: boolean;
  onInsertVideo: () => void;
  onExpandVideo: () => void;
}

export const RightFloatingVideoWidget: React.FC<RightFloatingVideoWidgetProps> = ({
  config,
  hidden = false,
  onInsertVideo,
  onExpandVideo,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const safeUrl = isSafeHttpOrRelativeUrl(config.videoUrl) ? config.videoUrl.trim() : '';
  const parsed = parseVideoSource(safeUrl);
  const hasVideo = parsed.kind !== 'none' && Boolean(safeUrl);
  const youtubeId = getYoutubeVideoId(safeUrl);
  const posterSrc =
    (isSafeHttpOrRelativeUrl(config.videoPoster) ? config.videoPoster : '') ||
    (youtubeId ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg` : '') ||
    '/src/assets/images/video_studio_poster_1796678147617.jpg';

  useEffect(() => {
    setPosterFailed(false);
  }, [posterSrc]);

  useEffect(() => {
    setIsPlaying(false);
  }, [safeUrl]);

  useEffect(() => {
    if (hidden && isPlaying) {
      setIsPlaying(false);
    }
  }, [hidden, isPlaying]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlaying && !hidden && !collapsed) {
      vid.muted = muted;
      vid.play().catch(() => {
        vid.muted = true;
        vid.play().catch(() => {});
      });
    } else {
      vid.pause();
    }
  }, [isPlaying, muted, hidden, collapsed]);

  if (hidden) {
    return null;
  }

  if (collapsed) {
    return (
      <aside
        aria-label="Miniatura de vídeo lateral recolhida"
        className="fixed right-2 top-[min(calc(50%+225px),calc(100vh-165px))] z-30 -translate-y-1/2"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Abrir miniatura de vídeo"
          aria-label="Abrir miniatura de vídeo"
          className="flex flex-col items-center gap-1 rounded-l-xl rounded-r-lg border border-emerald-500/40 bg-zinc-950/90 px-2 py-2.5 text-emerald-300 shadow-2xl backdrop-blur-md transition-colors hover:border-emerald-400 hover:text-white"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <Film className="h-3.5 w-3.5" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Miniatura flutuante de vídeo na lateral direita"
      className="fixed right-2 sm:right-3 top-[min(calc(50%+225px),calc(100vh-165px))] z-30 -translate-y-1/2 w-[136px] sm:w-[156px] overflow-hidden rounded-xl border border-zinc-700/90 bg-zinc-950/95 shadow-2xl backdrop-blur-md"
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-1 border-b border-zinc-800 bg-zinc-900/90 px-2 py-1">
        <div className="flex min-w-0 items-center gap-1">
          <Film className="h-2.5 w-2.5 shrink-0 text-emerald-400" />
          <span className="truncate font-display text-[10px] font-semibold text-zinc-100">
            {config.videoTitle || 'Vídeo'}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {hasVideo && (
            <button
              type="button"
              onClick={onExpandVideo}
              title="Expandir vídeo"
              aria-label="Expandir vídeo"
              className="inline-flex h-5 w-5 items-center justify-center rounded text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <Maximize2 className="h-2.5 w-2.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Recolher miniatura"
            aria-label="Recolher miniatura de vídeo"
            className="inline-flex h-5 w-5 items-center justify-center rounded text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Miniature Video Screen */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
        {hasVideo ? (
          parsed.kind === 'youtube' || parsed.kind === 'vimeo' ? (
            isPlaying ? (
              <iframe
                src={
                  parsed.kind === 'youtube'
                    ? `${parsed.src}&autoplay=1`
                    : `${parsed.src}&autoplay=1`
                }
                title={config.videoTitle || 'Vídeo de Apresentação'}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsPlaying(true)}
                aria-label="Reproduzir vídeo em miniatura"
                className="group relative flex h-full w-full items-center justify-center bg-zinc-950"
              >
                {!posterFailed ? (
                  <img
                    src={posterSrc}
                    alt={config.videoTitle || 'Capa do vídeo'}
                    referrerPolicy="no-referrer"
                    onError={() => setPosterFailed(true)}
                    className="h-full w-full object-cover opacity-85 transition-opacity group-hover:opacity-100"
                  />
                ) : (
                  <div className="h-full w-full bg-zinc-900" />
                )}
                <span className="absolute inline-flex h-8 w-8 items-center justify-center rounded-full border border-emerald-400/50 bg-zinc-950/85 text-emerald-300 shadow-lg transition-transform group-hover:scale-105">
                  <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                </span>
              </button>
            )
          ) : (
            <div className="relative h-full w-full bg-black">
              <video
                ref={videoRef}
                src={`${parsed.src}#t=0.1`}
                poster={!posterFailed ? posterSrc : undefined}
                muted={muted}
                loop
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-1 flex items-center justify-between px-1.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? 'Pausar miniatura' : 'Tocar miniatura'}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-zinc-950/85 text-white hover:border-emerald-400"
                >
                  {isPlaying ? (
                    <Pause className="h-3 w-3" />
                  ) : (
                    <Play className="ml-0.5 h-3 w-3 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-zinc-950/85 text-zinc-200 hover:border-emerald-400"
                >
                  {muted ? (
                    <VolumeX className="h-3 w-3" />
                  ) : (
                    <Volume2 className="h-3 w-3" />
                  )}
                </button>
              </div>
            </div>
          )
        ) : (
          <button
            type="button"
            onClick={onInsertVideo}
            className="group relative flex h-full w-full items-center justify-center bg-zinc-950"
            title="Inserir vídeo com senha"
          >
            {!posterFailed ? (
              <img
                src={posterSrc}
                alt="Área de vídeo em miniatura"
                referrerPolicy="no-referrer"
                onError={() => setPosterFailed(true)}
                className="h-full w-full object-cover opacity-55 transition-opacity group-hover:opacity-75"
              />
            ) : (
              <div className="h-full w-full bg-zinc-900" />
            )}
            <span className="absolute inline-flex h-7 w-7 items-center justify-center rounded-full border border-emerald-400/40 bg-zinc-950/85 text-emerald-300 shadow-md transition-transform group-hover:scale-105">
              <Play className="ml-0.5 h-3 w-3 fill-current" />
            </span>
          </button>
        )}
      </div>

      {/* Password-protected Insert / Edit Video CTA */}
      <div className="border-t border-zinc-800 bg-zinc-950 p-1.5">
        <button
          type="button"
          onClick={onInsertVideo}
          className="flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-[10px] font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap"
          title="Inserir ou trocar vídeo (protegido por senha)"
        >
          <Lock className="h-2.5 w-2.5 shrink-0" />
          <span>{hasVideo ? 'Trocar Vídeo' : 'Inserir Vídeo'}</span>
        </button>
      </div>
    </aside>
  );
};
