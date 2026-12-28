import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Globe,
  Pause,
  Play,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '../types';
import { getYoutubeVideoId, isSafeHttpOrRelativeUrl } from '../utils/video';

interface ChatFloatingProjectMiniProps {
  projects: ProjectItem[];
  viewerPaused?: boolean;
  onExpandProject?: (project: ProjectItem) => void;
}

export const ChatFloatingProjectMini: React.FC<ChatFloatingProjectMiniProps> = ({
  projects,
  viewerPaused = false,
  onExpandProject,
}) => {
  const visibleProjects = useMemo(
    () => projects.filter((p) => p.visible).sort((a, b) => a.order - b.order),
    [projects]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [manualPaused, setManualPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );
  const touchTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const onVisibilityChange = () => setIsTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  const count = visibleProjects.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const currentProject = count > 0 ? visibleProjects[safeIndex] : null;

  const safeUrl =
    currentProject && isSafeHttpOrRelativeUrl(currentProject.url)
      ? currentProject.url
      : '';
  const youtubeId = safeUrl ? getYoutubeVideoId(safeUrl) : null;
  const coverSrc = currentProject
    ? (
        currentProject.thumbnailUrl ||
        (youtubeId
          ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`
          : '')
      ).trim()
    : '';

  useEffect(() => {
    setImgFailed(false);
  }, [coverSrc, currentProject?.id]);

  useEffect(() => {
    return () => {
      if (touchTimeoutRef.current !== null) {
        window.clearTimeout(touchTimeoutRef.current);
      }
    };
  }, []);

  const isRunning =
    !collapsed && !viewerPaused && !manualPaused && !hovered && isTabVisible && count > 1;

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [isRunning, count]);

  if (!currentProject) {
    return null;
  }

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % count);
  };

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        aria-label="Mostrar miniatura de projetos acima do chat"
        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/70 bg-white/50 px-2.5 py-1 text-[10.5px] font-medium text-zinc-700 transition-colors hover:border-emerald-300 hover:bg-white/80"
      >
        <ChevronUp className="h-3 w-3 text-emerald-600" aria-hidden="true" />
        <span>Projetos</span>
        <span className="font-mono text-[9.5px] tabular-nums text-zinc-500">
          {safeIndex + 1}/{count}
        </span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Miniatura flutuante dos projetos acima do chat"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={() => {
        if (touchTimeoutRef.current !== null) {
          window.clearTimeout(touchTimeoutRef.current);
          touchTimeoutRef.current = null;
        }
        setHovered(true);
      }}
      onTouchEnd={() => {
        if (touchTimeoutRef.current !== null) {
          window.clearTimeout(touchTimeoutRef.current);
        }
        touchTimeoutRef.current = window.setTimeout(() => {
          setHovered(false);
          touchTimeoutRef.current = null;
        }, 1200);
      }}
      onTouchCancel={() => {
        if (touchTimeoutRef.current !== null) {
          window.clearTimeout(touchTimeoutRef.current);
          touchTimeoutRef.current = null;
        }
        setHovered(false);
      }}
      className="w-[216px] sm:w-[238px] overflow-hidden rounded-2xl border border-zinc-200/70 bg-transparent"
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-1 border-b border-zinc-200/60 bg-transparent px-2 py-1">
        <span className="truncate font-mono text-[9.5px] font-semibold tabular-nums text-zinc-600">
          Projeto {safeIndex + 1}/{count}
        </span>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setManualPaused((prev) => !prev)}
            aria-label={manualPaused ? 'Retomar troca automática' : 'Pausar troca automática'}
            title={manualPaused ? 'Retomar' : 'Pausar'}
            className="inline-flex h-5 w-5 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/40 hover:text-zinc-900"
          >
            {manualPaused ? (
              <Play className="h-2.5 w-2.5" aria-hidden="true" />
            ) : (
              <Pause className="h-2.5 w-2.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Minimizar miniatura acima do chat"
            title="Minimizar"
            className="inline-flex h-5 w-5 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/40 hover:text-zinc-900"
          >
            <ChevronDown className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Transparent Miniature Project Card */}
      <div className="flex items-center gap-1 bg-transparent p-1.5">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Projeto anterior"
          className="inline-flex h-6 w-5 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/40 hover:text-zinc-900"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onExpandProject?.(currentProject)}
          title={`Abrir ${currentProject.title}`}
          className="group/chatmini flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-zinc-200/60 bg-white/50 p-1 text-left transition-colors hover:border-emerald-300/80 hover:bg-white/75"
        >
          <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded-lg border border-zinc-200/70 bg-transparent">
            {coverSrc && !imgFailed ? (
              <img
                src={coverSrc}
                alt={currentProject.title}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition-transform duration-300 group-hover/chatmini:scale-105"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-emerald-50/40 text-emerald-600">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[10.5px] font-semibold leading-tight text-zinc-900 group-hover/chatmini:text-emerald-700">
              {currentProject.title}
            </p>
            <p className="mt-0.5 truncate text-[9px] leading-tight text-zinc-600">
              {currentProject.category || 'Projeto'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Próximo projeto"
          className="inline-flex h-6 w-5 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/40 hover:text-zinc-900"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};
