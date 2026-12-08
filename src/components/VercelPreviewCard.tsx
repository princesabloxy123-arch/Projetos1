import { ExternalLink, Globe, Maximize2, Monitor, Smartphone } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { ProjectItem } from '../types';
import { getDisplayHost, isSafeHttpOrRelativeUrl, parseVideoSource } from '../utils/video';

interface VercelPreviewCardProps {
  project: ProjectItem;
  onExpand: (project: ProjectItem) => void;
  compact?: boolean;
}

export const VercelPreviewCard: React.FC<VercelPreviewCardProps> = ({
  project,
  onExpand,
  compact = false,
}) => {
  const [viewMode, setViewMode] = useState<'live' | 'poster'>(
    project.previewMode === 'poster' && project.thumbnailUrl ? 'poster' : 'live'
  );
  const [deviceFrame, setDeviceFrame] = useState<'desktop' | 'mobile'>('desktop');
  const [imgFailed, setImgFailed] = useState(false);
  const [isNearViewport, setIsNearViewport] = useState(!compact);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(280);

  useEffect(() => {
    setViewMode(project.previewMode === 'poster' && project.thumbnailUrl ? 'poster' : 'live');
  }, [project.previewMode, project.thumbnailUrl]);

  useEffect(() => {
    setImgFailed(false);
  }, [project.thumbnailUrl]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (!compact || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        setIsNearViewport(entries.some((entry) => entry.isIntersecting));
      },
      { rootMargin: '120px' }
    );
    io.observe(el);

    return () => {
      io.disconnect();
    };
  }, [compact]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || viewMode !== 'live' || !isNearViewport) return;
    const update = () => {
      setContainerWidth(el.clientWidth || 280);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewMode, isNearViewport]);

  const safeUrl = isSafeHttpOrRelativeUrl(project.url) ? project.url : 'https://example.com';
  const displayHost = getDisplayHost(safeUrl);
  const parsedVideo = parseVideoSource(safeUrl);
  const isDirectVideoLink =
    parsedVideo.kind === 'youtube' ||
    parsedVideo.kind === 'vimeo' ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(safeUrl);

  const targetWidth = deviceFrame === 'desktop' ? 1024 : 390;
  const targetHeight = deviceFrame === 'desktop' ? 640 : 680;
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
          {!isDirectVideoLink && (
            <button
              type="button"
              onClick={() => setViewMode((prev) => (prev === 'live' ? 'poster' : 'live'))}
              className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0"
              title={viewMode === 'live' ? 'Mostrar capa visual' : 'Carregar site ao vivo'}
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

      {/* Preview Viewport — medium-to-small compact proportion */}
      <div
        ref={containerRef}
        className={`relative w-full overflow-hidden bg-zinc-950 ${
          compact ? 'aspect-[16/10]' : 'aspect-[16/10] min-h-[220px]'
        }`}
      >
        {isDirectVideoLink ? (
          parsedVideo.kind === 'youtube' || parsedVideo.kind === 'vimeo' ? (
            <iframe
              src={parsedVideo.src}
              title={project.title}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          ) : (
            <video
              src={parsedVideo.src}
              poster={project.thumbnailUrl || undefined}
              muted
              loop
              autoPlay
              playsInline
              controls
              className="h-full w-full object-cover"
            />
          )
        ) : viewMode === 'live' ? (
          <div className="relative flex h-full w-full items-start justify-center overflow-hidden bg-zinc-950">
            <div
              style={{
                width: `${targetWidth}px`,
                height: `${targetHeight}px`,
                transform: `scale(${scale})`,
                transformOrigin: 'top center',
              }}
              className="pointer-events-none shrink-0 bg-white"
            >
              {isNearViewport ? (
                <iframe
                  src={safeUrl}
                  title={project.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-xs text-zinc-500">
                  {displayHost}
                </div>
              )}
            </div>

            {/* Full-card clickable overlay so tapping/clicking anywhere opens the project */}
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Abrir projeto ${project.title}`}
              className="absolute inset-0 z-10 flex items-end justify-between bg-gradient-to-t from-black/75 via-transparent to-transparent px-2.5 pb-2 opacity-90 sm:opacity-0 transition-opacity duration-200 group-hover:opacity-100"
            >
              <span className="text-[11px] font-medium text-emerald-300">
                Abrir projeto ↗
              </span>
            </a>
          </div>
        ) : (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Abrir projeto ${project.title}`}
            className="relative block h-full w-full"
          >
            {project.thumbnailUrl && !imgFailed ? (
              <img
                src={project.thumbnailUrl}
                alt={`Prévia do projeto ${project.title}`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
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
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
            <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-emerald-300">
                Abrir projeto ↗
              </span>
            </div>
          </a>
        )}
      </div>

      {/* Clickable metadata footer */}
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block border-t border-zinc-800/70 px-3 py-2 transition-colors hover:bg-zinc-800/40"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-xs font-semibold text-zinc-100 group-hover:text-emerald-300 transition-colors truncate">
            {project.title}
          </h3>
          <span className="text-[11px] text-zinc-500 whitespace-nowrap shrink-0">
            {project.category}
          </span>
        </div>
        {project.description && (
          <p className="mt-0.5 text-[11px] leading-snug text-zinc-400 line-clamp-2">
            {project.description}
          </p>
        )}
      </a>
    </article>
  );
};
