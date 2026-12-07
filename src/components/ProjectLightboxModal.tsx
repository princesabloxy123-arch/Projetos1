import { ExternalLink, Globe, Monitor, Smartphone, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { ProjectItem } from '../types';
import { getDisplayHost, isSafeHttpOrRelativeUrl } from '../utils/video';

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

  useEffect(() => {
    if (!project) return;
    setMode(project.previewMode === 'poster' && project.thumbnailUrl ? 'poster' : 'live');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [project, onClose]);

  if (!project) return null;

  const safeUrl = isSafeHttpOrRelativeUrl(project.url) ? project.url : 'https://example.com';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Visualização de ${project.title}`}
      onClick={onClose}
    >
      <div
        className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/80 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-semibold text-white truncate">
                {project.title}
              </h3>
              <p className="font-mono text-xs text-zinc-400 truncate">
                {getDisplayHost(safeUrl)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'live' ? 'poster' : 'live'))}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              {mode === 'live' ? 'Ver Capa' : 'Ver Ao Vivo'}
            </button>

            {mode === 'live' && (
              <div className="hidden sm:flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
                <button
                  type="button"
                  onClick={() => setDevice('desktop')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    device === 'desktop'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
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
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Abrir site</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
              aria-label="Fechar visualização"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-1 items-center justify-center overflow-auto bg-zinc-950 p-3 sm:p-5">
          {mode === 'live' ? (
            <div
              className={`h-full overflow-hidden rounded-xl border border-zinc-800 bg-white transition-all duration-200 ${
                device === 'mobile' ? 'w-full max-w-[390px]' : 'w-full'
              }`}
            >
              <iframe
                src={safeUrl}
                title={project.title}
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                className="h-full w-full border-0"
              />
            </div>
          ) : project.thumbnailUrl ? (
            <img
              src={project.thumbnailUrl}
              alt={project.title}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full rounded-xl border border-zinc-800 object-contain"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-center">
              <Globe className="mb-3 h-10 w-10 text-zinc-600" />
              <p className="font-display text-lg font-semibold text-white">{project.title}</p>
              <p className="mt-1 text-sm text-zinc-400">{project.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
