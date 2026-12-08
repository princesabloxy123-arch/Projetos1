import {
  ExternalLink,
  Film,
  Globe,
  Loader2,
  Maximize2,
  Monitor,
  Pause,
  Play,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { ProjectItem } from '../types';
import {
  getDisplayHost,
  getYoutubeVideoId,
  isSafeHttpOrRelativeUrl,
  parseVideoSource,
} from '../utils/video';

interface VercelPreviewCardProps {
  project: ProjectItem;
  onExpand: (project: ProjectItem) => void;
  onOpenFlash?: (project: ProjectItem) => void;
  compact?: boolean;
  lazyMount?: boolean;
  keepAlive?: boolean;
  canAutoLoad?: boolean;
  onLoadSettled?: () => void;
  viewerRootRef?: React.RefObject<HTMLDivElement | null>;
  viewerPaused?: boolean;
}

export const VercelPreviewCard: React.FC<VercelPreviewCardProps> = ({
  project,
  onExpand,
  onOpenFlash,
  compact = false,
  lazyMount = false,
  keepAlive = false,
  canAutoLoad = true,
  onLoadSettled,
  viewerRootRef,
  viewerPaused = false,
}) => {
  const shouldLazyMount = compact || lazyMount;
  const [viewMode, setViewMode] = useState<'live' | 'poster'>(
    project.previewMode === 'poster' && project.thumbnailUrl ? 'poster' : 'live'
  );
  const [deviceFrame, setDeviceFrame] = useState<'desktop' | 'mobile'>('desktop');
  const [imgFailed, setImgFailed] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [hasEnteredViewer, setHasEnteredViewer] = useState(!shouldLazyMount);
  const [isInViewer, setIsInViewer] = useState(!shouldLazyMount);
  const [isPlayingMedia, setIsPlayingMedia] = useState(false);
  const [manualMuted, setManualMuted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const embedIframeRef = useRef<HTMLIFrameElement>(null);
  const [containerWidth, setContainerWidth] = useState(680);

  const safeUrl = isSafeHttpOrRelativeUrl(project.url) ? project.url : 'https://example.com';
  const displayHost = getDisplayHost(safeUrl);
  const parsedVideo = parseVideoSource(safeUrl);
  const youtubeId = getYoutubeVideoId(safeUrl);
  const isDirectVideoLink =
    parsedVideo.kind === 'youtube' ||
    parsedVideo.kind === 'vimeo' ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(safeUrl);

  const coverImage =
    project.thumbnailUrl ||
    (youtubeId ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg` : '');

  const [manualLive, setManualLive] = useState(false);
  const isActiveInViewer = isInViewer && !viewerPaused;
  const allowFrontFrame = canAutoLoad || manualLive || isInViewer;
  const shouldShowFrontFrame =
    allowFrontFrame && (keepAlive ? hasEnteredViewer : isActiveInViewer);
  const isAudioOn = isActiveInViewer && isPlayingMedia && !manualMuted;

  useEffect(() => {
    setViewMode(project.previewMode === 'poster' && project.thumbnailUrl ? 'poster' : 'live');
    setIsPlayingMedia(false);
    setManualLive(false);
  }, [project.id, project.previewMode, project.thumbnailUrl]);

  useEffect(() => {
    setImgFailed(false);
  }, [coverImage]);

  useEffect(() => {
    setIframeLoaded(false);
  }, [viewMode, project.url, deviceFrame]);

  useEffect(() => {
    if (iframeLoaded && onLoadSettled) {
      onLoadSettled();
    }
  }, [iframeLoaded, onLoadSettled]);

  // Never leave a loading indicator spinning beyond 450ms once the iframe starts rendering
  useEffect(() => {
    if (!iframeLoaded && viewMode === 'live' && shouldShowFrontFrame) {
      const timer = window.setTimeout(() => {
        setIframeLoaded(true);
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [iframeLoaded, viewMode, shouldShowFrontFrame]);

  // Pause video/audio automatically whenever the card leaves the viewer panel
  useEffect(() => {
    if (!isActiveInViewer && isPlayingMedia) {
      setIsPlayingMedia(false);
    }
  }, [isActiveInViewer, isPlayingMedia]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (!shouldLazyMount || typeof IntersectionObserver === 'undefined') {
      setIsInViewer(true);
      setHasEnteredViewer(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        setIsInViewer(visible);
        if (visible) {
          setHasEnteredViewer(true);
        }
      },
      {
        root: viewerRootRef?.current ?? null,
        rootMargin: '0px 2500px 0px 2500px',
        threshold: 0.01,
      }
    );
    io.observe(el);

    return () => {
      io.disconnect();
    };
  }, [shouldLazyMount, viewerRootRef]);

  // Direct <video> stays paused on first frame until the user presses Play, and pauses when leaving
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isActiveInViewer && isPlayingMedia) {
      video.muted = manualMuted;
      video.play().catch(() => {
        video.muted = true;
        video.play().catch(() => {});
      });
    } else {
      video.muted = true;
      video.pause();
    }
  }, [isActiveInViewer, isPlayingMedia, manualMuted]);

  // Control YouTube / Vimeo embed audio & playback when active
  useEffect(() => {
    const win = embedIframeRef.current?.contentWindow;
    if (!win || !iframeLoaded) return;

    if (parsedVideo.kind === 'youtube') {
      if (isActiveInViewer && isPlayingMedia) {
        win.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
        win.postMessage(
          JSON.stringify({
            event: 'command',
            func: manualMuted ? 'mute' : 'unMute',
            args: [],
          }),
          '*'
        );
      } else {
        win.postMessage(JSON.stringify({ event: 'command', func: 'mute', args: [] }), '*');
        win.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*');
      }
    } else if (parsedVideo.kind === 'vimeo') {
      if (isActiveInViewer && isPlayingMedia) {
        win.postMessage(JSON.stringify({ method: 'play' }), '*');
        win.postMessage(JSON.stringify({ method: 'setVolume', value: manualMuted ? 0 : 1 }), '*');
      } else {
        win.postMessage(JSON.stringify({ method: 'setVolume', value: 0 }), '*');
        win.postMessage(JSON.stringify({ method: 'pause' }), '*');
      }
    }
  }, [isActiveInViewer, isPlayingMedia, manualMuted, iframeLoaded, parsedVideo.kind]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || viewMode !== 'live' || !shouldShowFrontFrame) return;
    const update = () => {
      setContainerWidth(el.clientWidth || 680);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewMode, shouldShowFrontFrame]);

  const targetWidth = deviceFrame === 'desktop' ? 960 : 390;
  const targetHeight = deviceFrame === 'desktop' ? 600 : 680;
  const scale = Math.min(1, containerWidth / targetWidth);

  return (
    <article className="group rounded-xl border border-zinc-800/90 bg-zinc-900/80 overflow-hidden transition-colors duration-200 hover:border-zinc-600">
      {/* Compact Vercel-style browser chrome */}
      <div className="flex items-center justify-between gap-1.5 border-b border-zinc-800/90 bg-zinc-950 px-2.5 py-1.5">
        <div className="hidden sm:flex items-center gap-1 shrink-0" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-zinc-700" />
          <span className="h-2 w-2 rounded-full bg-zinc-700" />
          <span className="h-2 w-2 rounded-full bg-zinc-700" />
        </div>

        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={safeUrl}
          className="flex min-w-0 flex-1 items-center gap-1 rounded border border-zinc-800 bg-zinc-900/90 px-2 py-0.5 font-mono text-[10px] text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200"
        >
          <Globe className="h-2.5 w-2.5 shrink-0 text-zinc-500" />
          <span className="truncate">{displayHost}</span>
        </a>

        <div className="flex items-center gap-1 shrink-0">
          {isDirectVideoLink && (
            <>
              <button
                type="button"
                onClick={() => setIsPlayingMedia((p) => !p)}
                className={`inline-flex h-6 items-center gap-1 rounded border px-1.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isPlayingMedia && isActiveInViewer
                    ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white'
                }`}
                title={isPlayingMedia ? 'Pausar vídeo' : 'Reproduzir vídeo'}
              >
                {isPlayingMedia && isActiveInViewer ? (
                  <>
                    <Pause className="h-2.5 w-2.5" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="h-2.5 w-2.5" />
                    <span>Play</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setManualMuted((m) => !m)}
                className={`inline-flex h-6 w-6 items-center justify-center rounded border transition-colors ${
                  isAudioOn
                    ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-400 hover:text-emerald-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300'
                }`}
                title={isAudioOn ? 'Silenciar áudio' : 'Ativar áudio'}
                aria-label={isAudioOn ? 'Silenciar áudio' : 'Ativar áudio'}
              >
                {isAudioOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              </button>
            </>
          )}

          {!isDirectVideoLink && (
            <button
              type="button"
              onClick={() => {
                if (viewMode === 'live') {
                  setViewMode('poster');
                } else {
                  setManualLive(true);
                  setViewMode('live');
                }
              }}
              className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0"
              title={viewMode === 'live' ? 'Mostrar foto de capa' : 'Carregar site ao vivo'}
            >
              {viewMode === 'live' ? 'Capa' : 'Ao Vivo'}
            </button>
          )}

          {viewMode === 'live' && !isDirectVideoLink && !compact && (
            <button
              type="button"
              onClick={() => setDeviceFrame((prev) => (prev === 'desktop' ? 'mobile' : 'desktop'))}
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-800 bg-zinc-900 text-zinc-400 transition-colors hover:border-zinc-700 hover:text-white"
              title={deviceFrame === 'desktop' ? 'Simular tela mobile' : 'Simular tela desktop'}
              aria-label="Alternar proporção da visualização"
            >
              {deviceFrame === 'desktop' ? (
                <Smartphone className="h-3 w-3" />
              ) : (
                <Monitor className="h-3 w-3" />
              )}
            </button>
          )}

          {onOpenFlash && (
            <button
              type="button"
              onClick={() => onOpenFlash(project)}
              className="inline-flex h-6 items-center gap-1 rounded border border-emerald-500/35 bg-emerald-950/40 px-1.5 text-[10px] font-medium text-emerald-300 transition-colors hover:border-emerald-400 hover:text-white whitespace-nowrap shrink-0"
              title={`Abrir Flash Cinema de ${project.title}`}
              aria-label={`Abrir Flash Cinema de ${project.title}`}
            >
              <Film className="h-2.5 w-2.5" />
              {!compact && <span>Flash</span>}
            </button>
          )}

          <button
            type="button"
            onClick={() => onExpand(project)}
            className="inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-800 bg-zinc-900 text-zinc-400 transition-colors hover:border-zinc-700 hover:text-white"
            title="Expandir visualização"
            aria-label={`Expandir ${project.title}`}
          >
            <Maximize2 className="h-3 w-3" />
          </button>

          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-800 bg-zinc-900 text-zinc-400 transition-colors hover:border-zinc-700 hover:text-white"
            title="Abrir link em nova aba"
            aria-label={`Abrir ${project.title} em nova aba`}
          >
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Preview Viewport — First screen / paused front preview by default so the page stays light */}
      <div
        ref={containerRef}
        className={`relative w-full overflow-hidden bg-zinc-950 ${
          compact ? 'aspect-[16/10]' : 'aspect-[16/10] min-h-[260px] sm:min-h-[340px] md:min-h-[400px]'
        }`}
      >
        {isDirectVideoLink ? (
          parsedVideo.kind === 'youtube' || parsedVideo.kind === 'vimeo' ? (
            isPlayingMedia && isActiveInViewer ? (
              <div className="relative h-full w-full bg-zinc-950">
                {!iframeLoaded && (
                  <div className="pointer-events-none absolute top-2 right-2 z-10 inline-flex items-center gap-1.5 rounded-md bg-zinc-950/85 px-2 py-1 text-[10px] text-zinc-300">
                    <Loader2 className="h-3 w-3 animate-spin text-emerald-400" />
                    <span>Carregando...</span>
                  </div>
                )}
                <iframe
                  ref={embedIframeRef}
                  src={parsedVideo.src}
                  title={project.title}
                  onLoad={() => setIframeLoaded(true)}
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsPlayingMedia(true)}
                className="relative flex h-full w-full items-center justify-center bg-zinc-950 text-center"
                title={`Reproduzir ${project.title}`}
              >
                {coverImage && !imgFailed ? (
                  <img
                    src={coverImage}
                    alt={`Capa de ${project.title}`}
                    loading={shouldLazyMount ? 'lazy' : 'eager'}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 p-6">
                    <p className="font-display text-base font-semibold text-zinc-200">
                      {project.title}
                    </p>
                    <p className="mt-1 font-mono text-xs text-zinc-500">{displayHost}</p>
                  </div>
                )}
                <span className="absolute inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-zinc-950/80 text-white shadow-lg transition-transform group-hover:scale-105">
                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                </span>
              </button>
            )
          ) : (
            <div className="relative h-full w-full bg-zinc-950">
              <video
                ref={videoRef}
                src={`${parsedVideo.src}#t=0.1`}
                poster={project.thumbnailUrl || undefined}
                muted={!isAudioOn}
                loop
                playsInline
                preload="metadata"
                controls={isPlayingMedia}
                className="h-full w-full object-cover"
              />
              {!isPlayingMedia && (
                <button
                  type="button"
                  onClick={() => setIsPlayingMedia(true)}
                  className="absolute inset-0 flex items-center justify-center"
                  aria-label={`Reproduzir ${project.title}`}
                >
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-zinc-950/80 text-white shadow-lg transition-transform group-hover:scale-105">
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  </span>
                </button>
              )}
            </div>
          )
        ) : viewMode === 'live' ? (
          <div className="relative flex h-full w-full items-start justify-center overflow-hidden bg-zinc-950">
            {!iframeLoaded && shouldShowFrontFrame && (
              <div className="pointer-events-none absolute top-2 right-2 z-10 inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950/85 px-2 py-1 text-[10px] text-zinc-300">
                <Loader2 className="h-3 w-3 animate-spin text-emerald-400" />
                <span>Carregando...</span>
              </div>
            )}

            <div
              inert
              style={{
                width: `${targetWidth}px`,
                height: `${targetHeight}px`,
                transform: `scale(${scale})`,
                transformOrigin: 'top center',
                contain: 'layout style paint',
              }}
              className="pointer-events-none shrink-0 bg-zinc-950"
            >
              {shouldShowFrontFrame ? (
                <iframe
                  src={safeUrl}
                  title={project.title}
                  loading="eager"
                  tabIndex={-1}
                  referrerPolicy="no-referrer"
                  sandbox="allow-scripts allow-same-origin"
                  onLoad={() => setIframeLoaded(true)}
                  className="h-full w-full border-0 bg-transparent"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-950 p-6 text-center">
                  <Globe className="mb-2 h-8 w-8 text-zinc-700" />
                  <p className="font-display text-lg font-semibold text-zinc-300">{project.title}</p>
                  <p className="mt-1 font-mono text-sm text-zinc-500">{displayHost}</p>
                </div>
              )}
            </div>

            {/* Full-card clickable overlay so tapping/clicking opens the project without darkening the preview */}
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              draggable={false}
              aria-label={`Abrir projeto ${project.title}`}
              className="absolute inset-0 z-20"
            />

            {!allowFrontFrame && (
              <button
                type="button"
                onClick={() => setManualLive(true)}
                className="absolute bottom-3 right-3 z-30 rounded-lg border border-zinc-700 bg-zinc-900/90 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
              >
                Carregar tela
              </button>
            )}
          </div>
        ) : (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            aria-label={`Abrir projeto ${project.title}`}
            className="relative block h-full w-full"
          >
            {coverImage && !imgFailed ? (
              <img
                src={coverImage}
                alt={`Foto de capa do projeto ${project.title}`}
                loading={shouldLazyMount ? 'lazy' : 'eager'}
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 p-4 text-center">
                <Globe className="mb-1.5 h-6 w-6 text-zinc-600" />
                <p className="font-display text-xs font-semibold text-zinc-200">{project.title}</p>
                <p className="mt-0.5 font-mono text-[10px] text-zinc-500 truncate max-w-full">
                  {displayHost}
                </p>
              </div>
            )}
          </a>
        )}
      </div>

      {/* Clickable metadata footer */}
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        draggable={false}
        className={`block border-t border-zinc-800/70 transition-colors hover:bg-zinc-800/40 ${
          compact ? 'px-3 py-2' : 'px-4 py-3'
        }`}
      >
        <div className="flex items-baseline justify-between gap-2">
          <h3
            className={`font-display font-semibold text-zinc-100 group-hover:text-emerald-300 transition-colors truncate ${
              compact ? 'text-xs' : 'text-sm sm:text-base'
            }`}
          >
            {project.title}
          </h3>
          <span className="text-[11px] text-zinc-500 whitespace-nowrap shrink-0">
            {project.category}
          </span>
        </div>
        {project.description && (
          <p
            className={`mt-0.5 leading-snug text-zinc-400 line-clamp-2 ${
              compact ? 'text-[11px]' : 'text-xs'
            }`}
          >
            {project.description}
          </p>
        )}
      </a>
    </article>
  );
};
