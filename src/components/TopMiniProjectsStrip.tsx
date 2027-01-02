import { ChevronLeft, ChevronRight, Globe } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '../types';
import { getYoutubeVideoId, isSafeHttpOrRelativeUrl } from '../utils/video';

interface TopMiniProjectsStripProps {
  projects: ProjectItem[];
  viewerPaused?: boolean;
  onExpandProject: (project: ProjectItem) => void;
  ariaLabel?: string;
  className?: string;
}

interface TopMiniThumbProps {
  project: ProjectItem;
  index: number;
  onExpand: (project: ProjectItem) => void;
}

const TopMiniThumb: React.FC<TopMiniThumbProps> = ({
  project,
  index,
  onExpand,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const safeUrl = isSafeHttpOrRelativeUrl(project.url) ? project.url : '';
  const youtubeId = safeUrl ? getYoutubeVideoId(safeUrl) : null;
  const coverSrc = (
    project.thumbnailUrl ||
    (youtubeId ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg` : '')
  ).trim();

  useEffect(() => {
    setImgFailed(false);
  }, [coverSrc]);

  return (
    <button
      type="button"
      onClick={() => onExpand(project)}
      title={`Abrir ${project.title}`}
      className="group/mini flex w-[166px] sm:w-[194px] shrink-0 items-center gap-2 rounded-xl border border-zinc-200/65 bg-transparent px-2 py-1.5 text-left transition-colors hover:border-emerald-300/80 hover:bg-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
    >
      <div className="relative h-9 w-11 shrink-0 overflow-hidden rounded-lg border border-zinc-200/70 bg-transparent">
        {coverSrc && !imgFailed ? (
          <img
            src={coverSrc}
            alt={project.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-emerald-50/40 text-emerald-600">
            <Globe className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-semibold leading-tight text-zinc-900 group-hover/mini:text-emerald-700">
          {project.title}
        </p>
        <p className="mt-0.5 truncate text-[9.5px] leading-tight text-zinc-500">
          <span className="font-mono tabular-nums">{index + 1}.</span>{' '}
          {project.category || 'Projeto'}
        </p>
      </div>
    </button>
  );
};

export const TopMiniProjectsStrip: React.FC<TopMiniProjectsStripProps> = ({
  projects,
  onExpandProject,
  ariaLabel = 'Miniaturas dos projetos',
  className = 'mx-auto flex w-full max-w-[1600px] items-center gap-1.5 bg-transparent px-3 sm:px-6 pt-2.5 pb-0.5',
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const dragRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const visibleProjects = useMemo(
    () =>
      projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [projects]
  );

  const updateScrollBounds = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollBounds();
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => updateScrollBounds();
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateScrollBounds)
        : null;
    ro?.observe(el);
    window.addEventListener('resize', updateScrollBounds);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro?.disconnect();
      window.removeEventListener('resize', updateScrollBounds);
    };
  }, [visibleProjects.length, updateScrollBounds]);

  const scrollByAmount = (delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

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

  if (visibleProjects.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={ariaLabel}
      className={`${className} [contain:layout_paint]`}
    >
      <div className="flex w-full items-center gap-1.5">
        <button
          type="button"
          onClick={() => scrollByAmount(-260)}
          disabled={!canScrollLeft}
          aria-label="Puxar projetos para a esquerda"
          title="Voltar"
          className={`inline-flex h-10 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors ${
            canScrollLeft
              ? 'border-emerald-300/90 bg-white/90 text-emerald-700 shadow-sm hover:border-emerald-500 hover:bg-emerald-50'
              : 'border-zinc-200/60 bg-white/40 text-zinc-300 cursor-default'
          }`}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div
          ref={scrollRef}
          onMouseDown={handleMouseDown}
          onClickCapture={handleClickCapture}
          onDragStart={(e) => e.preventDefault()}
          className={`showcase-scroll flex min-w-0 flex-1 items-center gap-2.5 overflow-x-auto touch-pan-x overscroll-x-contain select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {visibleProjects.map((item, idx) => (
            <TopMiniThumb
              key={`top-strip-${item.id}`}
              project={item}
              index={idx}
              onExpand={onExpandProject}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollByAmount(260)}
          disabled={!canScrollRight}
          aria-label="Puxar projetos para o lado direito"
          title="Puxar para o lado"
          className={`inline-flex h-10 shrink-0 items-center gap-0.5 rounded-xl border px-2 transition-colors ${
            canScrollRight
              ? 'border-emerald-400 bg-white/95 text-emerald-800 shadow-sm hover:bg-emerald-50'
              : 'border-zinc-200/60 bg-white/40 text-zinc-300 cursor-default'
          }`}
        >
          <span className="hidden sm:inline text-[9.5px] font-bold uppercase tracking-wide">
            Puxe
          </span>
          <ChevronRight
            className={`h-4 w-4 ${canScrollRight ? 'animate-nudge-right' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>
    </section>
  );
};
