import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '../types';
import { VercelPreviewCard } from './VercelPreviewCard';

interface MiniProjectMarqueeProps {
  projects: ProjectItem[];
  position: 'top' | 'bottom';
  viewerPaused?: boolean;
  onExpandProject: (project: ProjectItem) => void;
}

export const MiniProjectMarquee: React.FC<MiniProjectMarqueeProps> = ({
  projects,
  position,
  viewerPaused = false,
  onExpandProject,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [loadSlot, setLoadSlot] = useState(0);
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

  const keepAlive = visibleProjects.length <= 12;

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
    setLoadSlot(0);
  }, [visibleProjects.length]);

  useEffect(() => {
    const maxSlots = visibleProjects.length - 1;
    if (loadSlot >= maxSlots) return;
    const timer = window.setTimeout(() => {
      setLoadSlot((prev) => Math.min(maxSlots, prev + 1));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadSlot, visibleProjects.length]);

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

  const advanceLoadSlot = useCallback(
    (slotIdx: number) => {
      const maxSlots = visibleProjects.length - 1;
      setLoadSlot((prev) => (prev <= slotIdx ? Math.min(maxSlots, slotIdx + 1) : prev));
    },
    [visibleProjects.length]
  );

  if (visibleProjects.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={position === 'top' ? 'Miniaturas no topo' : 'Miniaturas na base'}
      className="relative rounded-xl border border-zinc-800/80 bg-zinc-900/40 py-2.5"
    >
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByDirection('left')}
          aria-label="Puxar miniaturas para a esquerda"
          title="Puxar para a esquerda"
          className="absolute left-1.5 top-1/2 z-30 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-emerald-400/40 bg-zinc-950/90 text-emerald-300 shadow-lg backdrop-blur-sm transition-transform hover:scale-105 hover:border-emerald-400 hover:text-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByDirection('right')}
          aria-label="Puxar miniaturas para a direita"
          title="Puxar para a direita"
          className="absolute right-1.5 top-1/2 z-30 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-emerald-400/40 bg-zinc-950/90 text-emerald-300 shadow-lg backdrop-blur-sm transition-transform hover:scale-105 hover:border-emerald-400 hover:text-white"
        >
          <ChevronRight className="h-4 w-4" />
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
              compact
              lazyMount
              keepAlive={keepAlive}
              canAutoLoad={idx <= loadSlot}
              onLoadSettled={() => advanceLoadSlot(idx)}
              viewerRootRef={scrollRef}
              viewerPaused={viewerPaused}
            />
          </div>
        ))}
      </div>
    </section>
  );
};
