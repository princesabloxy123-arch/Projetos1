import { Globe, Pause, Play } from 'lucide-react';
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
  tabIndex: number;
  onExpand: (project: ProjectItem) => void;
}

const TopMiniThumb: React.FC<TopMiniThumbProps> = ({
  project,
  index,
  tabIndex,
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
      tabIndex={tabIndex}
      onClick={() => onExpand(project)}
      title={`Abrir ${project.title}`}
      className="group/mini flex w-[166px] sm:w-[194px] shrink-0 items-center gap-2 rounded-xl border border-zinc-200/65 bg-transparent px-2 py-1.5 text-left transition-colors hover:border-emerald-300/80 hover:bg-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
    >
      <div className="relative h-9 w-11 shrink-0 overflow-hidden rounded-lg border border-zinc-200/70 bg-transparent">
        {coverSrc && !imgFailed ? (
          <img
            src={coverSrc}
            alt={project.title}
            loading="eager"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover/mini:scale-105"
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
  viewerPaused = false,
  onExpandProject,
  ariaLabel = 'Miniaturas dos projetos no topo',
  className = 'mx-auto flex w-full max-w-[1600px] items-center gap-1.5 bg-transparent px-3 sm:px-6 pt-2.5 pb-0.5',
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstHalfRef = useRef<HTMLDivElement>(null);
  const scrollPosRef = useRef<number>(0);
  const touchTimeoutRef = useRef<number | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);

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

  useEffect(() => {
    return () => {
      if (touchTimeoutRef.current !== null) {
        window.clearTimeout(touchTimeoutRef.current);
      }
    };
  }, []);

  const syncScrollPos = useCallback(() => {
    if (!isDragging && (isHovered || manualPaused) && scrollRef.current) {
      scrollPosRef.current = scrollRef.current.scrollLeft;
    }
  }, [isDragging, isHovered, manualPaused]);

  const isAutoRunning =
    !viewerPaused &&
    !manualPaused &&
    !isHovered &&
    !isDragging &&
    visibleProjects.length > 0;

  // Smooth slow right-to-left continuous movement using an exact floating-point
  // accumulator so integer scrollLeft rounding never stalls the animation.
  useEffect(() => {
    if (!isAutoRunning) return;

    const el = scrollRef.current;
    const halfEl = firstHalfRef.current;
    if (!el || !halfEl) return;

    let rafId = 0;
    let lastTime = performance.now();
    const speedPxPerSec = 26; // Slow, smooth right -> left drift

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const halfWidth = halfEl.offsetWidth || Math.floor(el.scrollWidth / 2);
      if (halfWidth > 0 && el.scrollWidth > el.clientWidth) {
        // Increase scrollLeft so cards visually glide FROM RIGHT TO LEFT
        let next = scrollPosRef.current + speedPxPerSec * dt;
        if (next >= halfWidth) {
          next -= halfWidth;
        } else if (next < 0) {
          next += halfWidth;
        }
        scrollPosRef.current = next;
        el.scrollLeft = next;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isAutoRunning, visibleProjects.length]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const el = scrollRef.current;
      if (!el || !dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.startX;
      if (Math.abs(dx) > 6) {
        dragRef.current.moved = true;
      }
      const next = dragRef.current.startScrollLeft - dx;
      el.scrollLeft = next;
      scrollPosRef.current = el.scrollLeft;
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
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={() => {
        if (touchTimeoutRef.current !== null) {
          window.clearTimeout(touchTimeoutRef.current);
          touchTimeoutRef.current = null;
        }
        setIsHovered(true);
      }}
      onTouchEnd={() => {
        if (touchTimeoutRef.current !== null) {
          window.clearTimeout(touchTimeoutRef.current);
        }
        touchTimeoutRef.current = window.setTimeout(() => {
          setIsHovered(false);
          touchTimeoutRef.current = null;
        }, 1200);
      }}
      onTouchCancel={() => {
        if (touchTimeoutRef.current !== null) {
          window.clearTimeout(touchTimeoutRef.current);
          touchTimeoutRef.current = null;
        }
        setIsHovered(false);
      }}
      className={className}
    >
      <div
        ref={scrollRef}
        onScroll={syncScrollPos}
        onMouseDown={handleMouseDown}
        onClickCapture={handleClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className={`showcase-scroll scroll-auto flex flex-1 overflow-x-auto select-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {[0, 1].map((dupIdx) => (
          <div
            key={`top-strip-half-${dupIdx}`}
            ref={dupIdx === 0 ? firstHalfRef : undefined}
            aria-hidden={dupIdx === 1}
            className="flex shrink-0 items-center gap-2.5 pr-2.5"
          >
            {visibleProjects.map((item, idx) => (
              <TopMiniThumb
                key={`top-strip-${dupIdx}-${item.id}`}
                project={item}
                index={idx}
                tabIndex={dupIdx === 1 ? -1 : 0}
                onExpand={onExpandProject}
              />
            ))}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setManualPaused((prev) => !prev)}
        aria-label={
          manualPaused
            ? 'Retomar movimento das miniaturas'
            : 'Pausar movimento das miniaturas'
        }
        title={manualPaused ? 'Retomar' : 'Pausar'}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200/70 bg-transparent text-zinc-500 transition-colors hover:border-emerald-300 hover:bg-white/40 hover:text-zinc-900"
      >
        {manualPaused ? (
          <Play className="h-3 w-3" aria-hidden="true" />
        ) : (
          <Pause className="h-3 w-3" aria-hidden="true" />
        )}
      </button>
    </section>
  );
};
