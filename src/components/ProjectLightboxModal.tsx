import { ExternalLink, Globe, Loader2, Monitor, Smartphone, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { ProjectItem } from '../types';
import { getDisplayHost, isSafeHttpOrRelativeUrl, parseVideoSource } from '../utils/video';

interface ProjectLightboxModalProps {
  project: ProjectItem | null;
  onClose: () => void;
}

export const ProjectLightboxModal: React.FC<ProjectLightboxModalProps> = ({
  project,
  onClose,
}) => {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [mode, setMode] = useState<'live' | 'poster'>('live');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);

  useEffect(() => {
    if (!project) return;
    setMode(project.previewMode === 'poster' && project.thumbnailUrl ? 'poster' : 'live');
    setIframeLoaded(false);
    setSlowLoad(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [project, onClose]);

  useEffect(() => {
    setIframeLoaded(false);
    setSlowLoad(false);
    if (!project || mode !== 'live') return;
    const badgeTimer = window.setTimeout(() => {
      setIframeLoaded(true);
    }, 750);
    const slowTimer = window.setTimeout(() => {
      setSlowLoad(true);
    }, 3500);
    return () => {
      window.clearTimeout(badgeTimer);
      window.clearTimeout(slowTimer);
    };
  }, [project, mode, device]);

  if (!project) return null;

  const safeUrl = isSafeHttpOrRelativeUrl(project.url) ? project.url : 'https://example.com';
  const displayHost = getDisplayHost(safeUrl);
  const parsedVideo = parseVideoSource(safeUrl);
  const isDirectVideoLink =
    parsedVideo.kind === 'youtube' ||
    parsedVideo.kind === 'vimeo' ||
    /\.(mp4|webm|mov|m4v|3gp|mkv|ogv)(\?|$)/i.test(safeUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Visualização de ${project.title}`}
      onClick={onClose}
    >
      <div
        className="flex h-[94vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-semibold text-zinc-900 truncate">
                {project.title}
              </h3>
              <p className="font-mono text-xs text-zinc-500 truncate">
                {displayHost}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'live' ? 'poster' : 'live'))}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0"
            >
              {mode === 'live' ? 'Ver Capa' : 'Ver Ao Vivo'}
            </button>

            {mode === 'live' && !isDirectVideoLink && (
              <div className="hidden sm:flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1">
                <button
                  type="button"
                  onClick={() => setDevice('desktop')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    device === 'desktop'
                      ? 'bg-white text-zinc-950 shadow-2xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDevice('mobile')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    device === 'mobile'
                      ? 'bg-white text-zinc-950 shadow-2xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
            )}

            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Abrir site</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
              aria-label="Fechar visualização"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-1 items-center justify-center overflow-auto bg-zinc-100 p-3 sm:p-5">
          {mode === 'live' ? (
            isDirectVideoLink ? (
              parsedVideo.kind === 'youtube' || parsedVideo.kind === 'vimeo' ? (
                <div className="relative h-full w-full overflow-hidden rounded-xl border border-zinc-200 bg-white">
                  {!iframeLoaded && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white text-xs text-zinc-700">
                      <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                      <span>Carregando vídeo...</span>
                    </div>
                  )}
                  <iframe
                    src={parsedVideo.src}
                    title={project.title}
                    onLoad={() => setIframeLoaded(true)}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className={`h-full w-full border-0 transition-opacity duration-200 ${
                      iframeLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </div>
              ) : (
                <video
                  src={parsedVideo.src}
                  poster={project.thumbnailUrl || undefined}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="max-h-full max-w-full rounded-xl border border-zinc-200 bg-black"
                />
              )
            ) : (
              <div
                className={`relative h-full overflow-hidden rounded-xl border border-zinc-200 bg-white transition-all duration-200 ${
                  device === 'mobile' ? 'w-full max-w-[390px]' : 'w-full'
                }`}
              >
                {!iframeLoaded && (
                  <div className="absolute top-3 right-3 z-10 flex items-center gap-2 rounded-lg border border-zinc-200 bg-white/95 px-3 py-1.5 text-xs text-zinc-800 shadow-lg">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                    <span>Carregando...</span>
                    {slowLoad && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-1 font-medium text-emerald-700 hover:text-emerald-600 underline"
                      >
                        Abrir em nova aba
                      </a>
                    )}
                  </div>
                )}

                <iframe
                  src={safeUrl}
                  title={project.title}
                  referrerPolicy="no-referrer"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  onLoad={() => setIframeLoaded(true)}
                  className="h-full w-full border-0 bg-white"
                />
              </div>
            )
          ) : project.thumbnailUrl ? (
            <img
              src={project.thumbnailUrl}
              alt={project.title}
              decoding="async"
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full rounded-xl border border-zinc-200 object-contain"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-center">
              <Globe className="mb-3 h-10 w-10 text-zinc-400" />
              <p className="font-display text-lg font-semibold text-zinc-900">{project.title}</p>
              <p className="mt-1 text-sm text-zinc-600">{project.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
