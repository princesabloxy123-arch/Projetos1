import { ChevronLeft, ChevronRight, Flower2, Globe, Heart, Pause, Play } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '../types';

interface LeftFloatingProjectMenuProps {
  projects: ProjectItem[];
  viewerPaused?: boolean;
  onExpandProject: (project: ProjectItem) => void;
}

const MENU_LIKES_KEY = 'vitrine_left_menu_likes_v1';

interface StoredLikesState {
  menuLiked: boolean;
  menuCount: number;
  projectLikes: Record<string, boolean>;
}

const DEFAULT_LIKES_STATE: StoredLikesState = {
  menuLiked: false,
  menuCount: 1,
  projectLikes: {},
};

function readStoredLikes(): StoredLikesState {
  try {
    const raw = localStorage.getItem(MENU_LIKES_KEY);
    if (!raw) return DEFAULT_LIKES_STATE;
    const parsed = JSON.parse(raw) as Partial<StoredLikesState>;
    return {
      menuLiked: Boolean(parsed.menuLiked),
      menuCount:
        typeof parsed.menuCount === 'number' && parsed.menuCount >= 0
          ? Math.floor(parsed.menuCount)
          : DEFAULT_LIKES_STATE.menuCount,
      projectLikes:
        parsed.projectLikes && typeof parsed.projectLikes === 'object'
          ? parsed.projectLikes
          : {},
    };
  } catch {
    return DEFAULT_LIKES_STATE;
  }
}

function writeStoredLikes(next: StoredLikesState): void {
  try {
    localStorage.setItem(MENU_LIKES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

interface ThumbBoxProps {
  src: string;
  alt: string;
}

const ThumbBox: React.FC<ThumbBoxProps> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);
  const validSrc = src.trim();

  if (!validSrc || failed) {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-gradient-to-br from-rose-50 to-emerald-50 text-rose-500">
        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-8 w-8 shrink-0 rounded-lg border border-zinc-200 bg-zinc-100 object-cover"
    />
  );
};

export const LeftFloatingProjectMenu: React.FC<LeftFloatingProjectMenuProps> = ({
  projects,
  viewerPaused = false,
  onExpandProject,
}) => {
  // Always open by default so visitors immediately see every project scrolling
  const [collapsed, setCollapsed] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [likes, setLikes] = useState<StoredLikesState>(() => readStoredLikes());
  const [heartPop, setHeartPop] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const firstHalfRef = useRef<HTMLDivElement>(null);
  const scrollPosRef = useRef<number | null>(null);
  const touchTimeoutRef = useRef<number | null>(null);
  const metricsRef = useRef({ halfHeight: 0, scrollHeight: 0, clientHeight: 0 });
  const [pageHidden, setPageHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );

  const visibleProjects = useMemo(
    () => projects.filter((p) => p.visible).sort((a, b) => a.order - b.order),
    [projects]
  );

  useEffect(() => {
    writeStoredLikes(likes);
  }, [likes]);

  useEffect(() => {
    return () => {
      if (touchTimeoutRef.current !== null) {
        window.clearTimeout(touchTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onVisibility = () => setPageHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (collapsed || visibleProjects.length === 0) return;
    const el = viewportRef.current;
    const halfEl = firstHalfRef.current;
    if (!el || !halfEl) return;

    const measure = () => {
      metricsRef.current = {
        halfHeight: halfEl.offsetHeight || Math.floor(el.scrollHeight / 2),
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      };
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(halfEl);
    return () => ro.disconnect();
  }, [collapsed, visibleProjects.length]);

  const isRunning =
    !collapsed &&
    !viewerPaused &&
    !manualPaused &&
    !hovered &&
    !pageHidden &&
    visibleProjects.length > 0;

  // Seamless top-to-bottom continuous movement powered by requestAnimationFrame.
  // Reads cached ResizeObserver metrics instead of DOM layout props every frame (zero reflows).
  useEffect(() => {
    if (collapsed || visibleProjects.length === 0) return;

    const el = viewportRef.current;
    const halfEl = firstHalfRef.current;
    if (!el || !halfEl) return;

    if (scrollPosRef.current === null || scrollPosRef.current <= 0) {
      const initHalf = metricsRef.current.halfHeight || halfEl.offsetHeight || Math.floor(el.scrollHeight / 2);
      if (initHalf > 0) {
        metricsRef.current.halfHeight = initHalf;
        scrollPosRef.current = initHalf;
        el.scrollTop = initHalf;
      }
    }

    if (!isRunning) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    const speedPxPerSec = 38;

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const { halfHeight, scrollHeight, clientHeight } = metricsRef.current;
      if (halfHeight > 0 && scrollHeight > clientHeight) {
        let current = scrollPosRef.current ?? 0;
        current -= speedPxPerSec * dt;
        if (current <= 0) {
          current += halfHeight;
        } else if (current >= halfHeight * 2) {
          current = current % halfHeight;
        }
        scrollPosRef.current = current;
        el.scrollTop = current;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [collapsed, isRunning, visibleProjects.length]);

  const handleViewportScroll = () => {
    // Only sync accumulator from DOM when user is scrolling manually (auto-scroll paused)
    if (!isRunning && viewportRef.current) {
      scrollPosRef.current = viewportRef.current.scrollTop;
    }
  };

  const handleToggleMenuLike = () => {
    setLikes((prev) => {
      const nextLiked = !prev.menuLiked;
      const nextCount = Math.max(0, prev.menuCount + (nextLiked ? 1 : -1));
      return {
        ...prev,
        menuLiked: nextLiked,
        menuCount: nextCount,
      };
    });
    setHeartPop(true);
    window.setTimeout(() => setHeartPop(false), 260);
  };

  const handleToggleProjectLike = (
    e: React.MouseEvent<HTMLButtonElement>,
    projectId: string
  ) => {
    e.stopPropagation();
    setLikes((prev) => ({
      ...prev,
      projectLikes: {
        ...prev.projectLikes,
        [projectId]: !prev.projectLikes[projectId],
      },
    }));
  };

  if (visibleProjects.length === 0) {
    return null;
  }

  if (collapsed) {
    return (
      <aside
        aria-label="Menu flutuante de projetos"
        className="pointer-events-auto shrink-0"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Abrir menu flutuante de projetos"
          className="flex flex-col items-center gap-1.5 rounded-xl border border-zinc-200/80 bg-white/75 px-2 py-2.5 text-zinc-800 transition-colors hover:border-rose-300/80 hover:bg-white/95"
        >
          <Flower2 className="h-4 w-4 text-rose-500" aria-hidden="true" />
          <Heart
            className={`h-3.5 w-3.5 ${
              likes.menuLiked ? 'fill-rose-500 text-rose-500' : 'text-rose-400'
            }`}
            aria-hidden="true"
          />
          <span className="font-mono text-[9px] font-semibold tabular-nums text-zinc-700">
            {visibleProjects.length}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Menu flutuante de projetos"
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
      className="pointer-events-auto flex min-h-0 flex-1 max-h-[395px] w-[160px] sm:w-[184px] flex-col overflow-hidden rounded-2xl border border-zinc-200/60 bg-transparent [contain:layout_paint]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-1 border-b border-zinc-200/60 bg-transparent px-2.5 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Flower2 className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
          <span className="truncate font-display text-[11px] font-semibold text-zinc-900">
            Projetos
          </span>
          <span className="font-mono text-[10px] tabular-nums text-zinc-500 shrink-0">
            {visibleProjects.length}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setManualPaused((prev) => !prev)}
            aria-label={manualPaused ? 'Retomar rolagem dos projetos' : 'Pausar rolagem dos projetos'}
            title={manualPaused ? 'Retomar' : 'Pausar'}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
          >
            {manualPaused ? (
              <Play className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Pause className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Minimizar menu de projetos"
            title="Minimizar"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Top-to-Bottom Continuous Vertical Showcase */}
      <div className="relative flex min-h-0 flex-1 flex-col bg-transparent">

        <div
          ref={viewportRef}
          onScroll={handleViewportScroll}
          className="showcase-scroll scroll-auto min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
        >
          {[0, 1].map((dupIdx) => (
            <div
              key={`float-half-${dupIdx}`}
              ref={dupIdx === 0 ? firstHalfRef : undefined}
              aria-hidden={dupIdx === 1}
              className="flex flex-col gap-1.5 px-2 pb-1.5"
            >
              {visibleProjects.map((project, idx) => {
                const isProjLiked = Boolean(likes.projectLikes[project.id]);
                return (
                  <div
                    key={`float-item-${dupIdx}-${project.id}`}
                    className="group/item flex items-center gap-1.5 rounded-xl border border-zinc-200/60 bg-white/45 p-1.5 transition-colors hover:border-rose-300/80 hover:bg-rose-50/70"
                  >
                    <button
                      type="button"
                      tabIndex={dupIdx === 1 ? -1 : 0}
                      onClick={() => onExpandProject(project)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    >
                      <ThumbBox src={project.thumbnailUrl} alt={project.title} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[10.5px] font-semibold leading-tight text-zinc-900 group-hover/item:text-rose-700">
                          {project.title}
                        </p>
                        <p className="mt-0.5 truncate text-[9px] leading-tight text-zinc-500">
                          <span className="font-mono tabular-nums">{idx + 1}.</span>{' '}
                          {project.category || 'Projeto'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      tabIndex={dupIdx === 1 ? -1 : 0}
                      onClick={(e) => handleToggleProjectLike(e, project.id)}
                      aria-label={
                        isProjLiked
                          ? `Remover curtida de ${project.title}`
                          : `Curtir ${project.title}`
                      }
                      aria-pressed={isProjLiked}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white hover:text-rose-500"
                    >
                      <Heart
                        className={`h-3 w-3 transition-transform ${
                          isProjLiked ? 'fill-rose-500 text-rose-500 scale-110' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Footer Like Bar */}
      <div className="flex items-center justify-between gap-1.5 border-t border-zinc-200/60 bg-transparent px-2.5 py-2">
        <span className="inline-flex min-w-0 items-center gap-1 text-[10px] font-medium text-zinc-700">
          <Flower2 className="h-3 w-3 shrink-0 text-rose-500" aria-hidden="true" />
          <span className="truncate">Vitrine</span>
        </span>

        <button
          type="button"
          onClick={handleToggleMenuLike}
          aria-pressed={likes.menuLiked}
          aria-label={likes.menuLiked ? 'Descurtir vitrine' : 'Curtir vitrine'}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition-all whitespace-nowrap shrink-0 ${
            likes.menuLiked
              ? 'border-rose-300 bg-rose-500 text-white shadow-sm'
              : 'border-rose-200/80 bg-white/60 text-rose-600 hover:border-rose-400 hover:bg-rose-50/80'
          } ${heartPop ? 'scale-105' : ''}`}
        >
          <Heart
            className={`h-3 w-3 ${
              likes.menuLiked ? 'fill-white text-white' : 'fill-rose-500/20 text-rose-500'
            }`}
            aria-hidden="true"
          />
          <span>Curtir</span>
          <span className="font-mono text-[10px] tabular-nums opacity-90">
            {likes.menuCount}
          </span>
        </button>
      </div>
    </aside>
  );
};
