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
  tabIndex: number;
  onExpand?: (project: ProjectItem) => void;
}

const GameMiniCard: React.FC<GameMiniCardProps> = ({ game, tabIndex, onExpand }) => {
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
      tabIndex={tabIndex}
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
            className="h-full w-full object-cover transition-transform duration-300 group-hover/game:scale-105"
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
  viewerPaused = false,
  onExpandProject,
  onOpenAdminGames,
}) => {
  const headerRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstHalfRef = useRef<HTMLDivElement>(null);
  const scrollPosRef = useRef<number>(0);
  const touchTimeoutRef = useRef<number | null>(null);
  const metricsRef = useRef({ halfWidth: 0, scrollWidth: 0, clientWidth: 0 });
  const [hovered, setHovered] = useState(false);
  const [inView, setInView] = useState(true);
  const [pageHidden, setPageHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );

  const gameProjects = useMemo(
    () =>
      projects
        .filter((p) => isGameProject(p))
        .sort((a, b) => a.order - b.order),
    [projects]
  );

  // Repeat games inside each half so even 1 or 2 games fill wide screens seamlessly
  const repeatedGames = useMemo(() => {
    if (gameProjects.length === 0) return [];
    const targetMinItems = 8;
    const repeats = Math.max(1, Math.ceil(targetMinItems / gameProjects.length));
    const list: { game: ProjectItem; uniqueKey: string }[] = [];
    for (let r = 0; r < repeats; r++) {
      for (const game of gameProjects) {
        list.push({ game, uniqueKey: `${r}-${game.id}` });
      }
    }
    return list;
  }, [gameProjects]);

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
    const el = headerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting));
      },
      { rootMargin: '60px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [repeatedGames.length]);

  useEffect(() => {
    const el = scrollRef.current;
    const halfEl = firstHalfRef.current;
    if (!el || !halfEl) return;

    const measure = () => {
      metricsRef.current = {
        halfWidth: halfEl.offsetWidth || Math.floor(el.scrollWidth / 2),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      };
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(halfEl);
    return () => ro.disconnect();
  }, [repeatedGames.length]);

  const isAutoRunning =
    !viewerPaused && !hovered && inView && !pageHidden && repeatedGames.length > 0;

  useEffect(() => {
    if (!isAutoRunning) return;

    const el = scrollRef.current;
    if (!el) return;

    let rafId = 0;
    let lastTime = performance.now();
    const speedPxPerSec = 28;

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const { halfWidth, scrollWidth, clientWidth } = metricsRef.current;
      if (halfWidth > 0 && scrollWidth > clientWidth) {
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
  }, [isAutoRunning, repeatedGames.length]);

  if (gameProjects.length === 0) {
    return (
      <header
        aria-label="Miniaturas de jogos no topo"
        className="w-full border-b border-zinc-200 bg-transparent py-2 px-3"
      >
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-center gap-2 text-xs text-zinc-700">
          <Gamepad2 className="h-3.5 w-3.5 text-sky-600 shrink-0" aria-hidden="true" />
          <span className="font-medium text-center">
            Nenhum jogo cadastrado ainda para passar em miniatura no topo.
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
      ref={headerRef}
      aria-label="Miniaturas de jogos em movimento"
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
      className="w-full overflow-hidden border-b border-zinc-200 bg-transparent py-1.5 select-none [contain:layout_paint]"
    >
      <div
        ref={scrollRef}
        className="showcase-scroll scroll-auto flex w-full overflow-x-auto px-2"
      >
        {[0, 1].map((dupIdx) => (
          <div
            key={`games-top-half-${dupIdx}`}
            ref={dupIdx === 0 ? firstHalfRef : undefined}
            aria-hidden={dupIdx === 1}
            className="flex shrink-0 items-center gap-2 pr-2"
          >
            {repeatedGames.map(({ game, uniqueKey }) => (
              <GameMiniCard
                key={`games-top-${dupIdx}-${uniqueKey}`}
                game={game}
                tabIndex={dupIdx === 1 ? -1 : 0}
                onExpand={onExpandProject}
              />
            ))}
          </div>
        ))}
      </div>
    </header>
  );
};
