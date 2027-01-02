import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '../types';
import { VercelPreviewCard } from './VercelPreviewCard';

interface MiniProjectMarqueeProps {
  projects: ProjectItem[];
  position: 'top' | 'bottom';
  viewerPaused?: boolean;
  onExpandProject: (project: ProjectItem) => void;
  onOpenFlash?: (project: ProjectItem) => void;
}

export const MiniProjectMarquee: React.FC<MiniProjectMarqueeProps> = ({
  projects,
  position,
  viewerPaused = false,
  onExpandProject,
  onOpenFlash,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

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

  const keepAlive = visibleProjects.length <= 10;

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
    const step = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'right' ? step : -step,
      behavior: 'smooth',
    });
  };

  if (visibleProjects.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={position === 'top' ? 'Miniaturas no topo' : 'Miniaturas na base'}
      className="relative rounded-xl border border-zinc-200 bg-zinc-50/75 py-2.5"
    >
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByDirection('left')}
          aria-label="Puxar projetos para a esquerda"
          title="Puxar para a esquerda"
          className="absolute left-2 top-1/2 z-30 -translate-y-1/2 inline-flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-white shadow-[0_8px_22px_rgba(37,99,235,0.45)] transition-colors hover:bg-blue-700 active:scale-95"
        >
          <ChevronLeft className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2.75} aria-hidden="true" />
        </button>
      )}

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByDirection('right')}
          aria-label="Puxar projetos para a direita"
          title="Puxar para o lado"
          className="absolute right-2 top-1/2 z-30 -translate-y-1/2 inline-flex h-11 sm:h-12 items-center gap-0.5 rounded-full border-2 border-white bg-blue-600 px-3 sm:px-3.5 text-white shadow-[0_8px_22px_rgba(37,99,235,0.45)] transition-colors hover:bg-blue-700 active:scale-95"
        >
          <span className="hidden sm:inline text-[10px] font-extrabold uppercase tracking-wide">
            Puxe
          </span>
          <ChevronRight
            className="animate-nudge-right h-6 w-6 sm:h-7 sm:w-7"
            strokeWidth={2.75}
            aria-hidden="true"
          />
        </button>
      )}

      <div
        ref={scrollRef}
        onScroll={updateScrollArrows}
        onMouseDown={handleMouseDown}
        onClickCapture={handleClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className={`showcase-scroll flex gap-3 overflow-x-auto px-3 select-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {visibleProjects.map((item, idx) => (
          <div
            key={`mini-${position}-${item.id}`}
            className="w-[210px] sm:w-[250px] shrink-0"
          >
            <VercelPreviewCard
              project={item}
              onExpand={onExpandProject}
              onOpenFlash={onOpenFlash}
              compact
              lazyMount={position === 'bottom' ? idx >= 1 : idx >= 2}
              keepAlive={keepAlive}
              canAutoLoad
              viewerRootRef={scrollRef}
              viewerPaused={viewerPaused}
            />
          </div>
        ))}
      </div>
    </section>
  );
};
