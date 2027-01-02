import { ChevronLeft, ChevronRight, Flower2, Globe, Heart } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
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

const BASE_MENU_LIKES = 1325;

const DEFAULT_LIKES_STATE: StoredLikesState = {
  menuLiked: false,
  menuCount: BASE_MENU_LIKES,
  projectLikes: {},
};

function readStoredLikes(): StoredLikesState {
  try {
    const raw = localStorage.getItem(MENU_LIKES_KEY);
    if (!raw) return DEFAULT_LIKES_STATE;
    const parsed = JSON.parse(raw) as Partial<StoredLikesState>;
    const menuLiked = Boolean(parsed.menuLiked);
    const rawCount =
      typeof parsed.menuCount === 'number' && parsed.menuCount >= 0
        ? Math.floor(parsed.menuCount)
        : BASE_MENU_LIKES;
    const menuCount =
      rawCount < BASE_MENU_LIKES
        ? BASE_MENU_LIKES + (menuLiked ? 1 : 0)
        : rawCount;
    return {
      menuLiked,
      menuCount,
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
  onExpandProject,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [likes, setLikes] = useState<StoredLikesState>(() => readStoredLikes());
  const [heartPop, setHeartPop] = useState(false);

  const visibleProjects = useMemo(
    () => projects.filter((p) => p.visible).sort((a, b) => a.order - b.order),
    [projects]
  );

  useEffect(() => {
    writeStoredLikes(likes);
  }, [likes]);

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
      aria-label="Menu fixo de projetos na lateral esquerda"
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

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Minimizar menu de projetos"
          title="Minimizar"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Fixed Manual Scroll Project List */}
      <div className="showcase-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden touch-pan-y overscroll-y-contain">
        <div className="flex flex-col gap-1.5 p-2">
          {visibleProjects.map((project, idx) => {
            const isProjLiked = Boolean(likes.projectLikes[project.id]);
            return (
              <div
                key={`float-item-${project.id}`}
                className="group/item flex items-center gap-1.5 rounded-xl border border-zinc-200/60 bg-white/45 p-1.5 transition-colors hover:border-rose-300/80 hover:bg-rose-50/70"
              >
                <button
                  type="button"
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
                    className={`h-3 w-3 ${
                      isProjLiked ? 'fill-rose-500 text-rose-500' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            );
          })}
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
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
            {likes.menuCount.toLocaleString('pt-BR')}
          </span>
        </button>
      </div>
    </aside>
  );
};
