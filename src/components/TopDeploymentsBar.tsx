import { Gamepad2 } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '../types';
import { isGameProject } from '../utils/games';
import { getYoutubeVideoId, isSafeHttpOrRelativeUrl } from '../utils/video';

interface TopDeploymentsBarProps {
  projects: ProjectItem[];
  viewerPaused?: boolean;
  onExpandProject?: (project: ProjectItem) => void;
  onOpenAdminGames?: () => void;
}

interface GameMiniCardProps {
  game: ProjectItem;
  onExpand?: (project: ProjectItem) => void;
}

const GameMiniCard: React.FC<GameMiniCardProps> = ({ game, onExpand }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const safeUrl = isSafeHttpOrRelativeUrl(game.url) ? game.url : '';
  const youtubeId = safeUrl ? getYoutubeVideoId(safeUrl) : null;
  const coverSrc = (
    game.thumbnailUrl ||
    (youtubeId ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg` : '')
  ).trim();

  useEffect(() => {
    setImgFailed(false);
  }, [coverSrc]);

  return (
    <button
      type="button"
      onClick={() => onExpand?.(game)}
      title={`Abrir ${game.title}`}
      className="group/game flex shrink-0 items-center gap-2 rounded-lg border border-sky-200/80 bg-transparent px-2 py-1 text-left transition-colors hover:border-sky-400 hover:bg-sky-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
    >
      <div className="relative h-7 w-9 shrink-0 overflow-hidden rounded-md border border-sky-200/80 bg-sky-50/40">
        {coverSrc && !imgFailed ? (
          <img
            src={coverSrc}
            alt={game.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sky-600">
            <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="min-w-0 max-w-[135px]">
        <p className="truncate text-[10.5px] font-semibold leading-tight text-zinc-900 group-hover/game:text-sky-700">
          {game.title}
        </p>
        <p className="truncate text-[9px] leading-tight text-sky-700/80">
          {game.category || 'Jogo / Bet'}
        </p>
      </div>
    </button>
  );
};

export const TopDeploymentsBar: React.FC<TopDeploymentsBarProps> = ({
  projects,
  onExpandProject,
  onOpenAdminGames,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const gameProjects = useMemo(
    () =>
      projects
        .filter((p) => isGameProject(p))
        .sort((a, b) => a.order - b.order),
    [projects]
  );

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

  if (gameProjects.length === 0) {
    return (
      <header
        aria-label="Miniaturas de jogos no topo"
        className="w-full border-b border-zinc-200 bg-transparent py-2 px-3"
      >
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-center gap-2 text-xs text-zinc-700">
          <Gamepad2 className="h-3.5 w-3.5 text-sky-600 shrink-0" aria-hidden="true" />
          <span className="font-medium text-center">
            Nenhum jogo cadastrado ainda para aparecer em miniatura no topo.
          </span>
          {onOpenAdminGames && (
            <button
              type="button"
              onClick={onOpenAdminGames}
              className="rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 transition-colors hover:bg-sky-600 hover:text-white whitespace-nowrap shrink-0"
            >
              Adicionar Jogo
            </button>
          )}
        </div>
      </header>
    );
  }

  return (
    <header
      aria-label="Miniaturas de jogos no topo"
      className="w-full overflow-hidden border-b border-zinc-200 bg-transparent py-1.5 select-none [contain:layout_paint]"
    >
      <div
        ref={scrollRef}
        onMouseDown={handleMouseDown}
        onClickCapture={handleClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className={`showcase-scroll flex w-full items-center gap-2 overflow-x-auto touch-pan-x overscroll-x-contain px-2 ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {gameProjects.map((game) => (
          <GameMiniCard
            key={`games-top-${game.id}`}
            game={game}
            onExpand={onExpandProject}
          />
        ))}
      </div>
    </header>
  );
};
