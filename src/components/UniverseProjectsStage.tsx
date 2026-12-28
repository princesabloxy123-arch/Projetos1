import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Gamepad2,
  Globe,
  Maximize2,
  Pause,
  Play,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '../types';
import { trackAnalyticsEvent } from '../utils/analytics';
import { isGameProject } from '../utils/games';
import { getYoutubeVideoId, isSafeHttpOrRelativeUrl } from '../utils/video';

interface UniverseProjectsStageProps {
  projects: ProjectItem[];
  viewerPaused?: boolean;
  compact?: boolean;
  onExpandProject: (project: ProjectItem) => void;
  onOpenFlash?: (project: ProjectItem) => void;
  onOpenAdminProjects: () => void;
}

interface OrbitParams {
  ringRatioX: number;
  ringRatioY: number;
  baseAngle: number;
  speed: number;
  bobAmp: number;
  bobSpeed: number;
  tilt: number;
}

interface StarDot {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

function resolveCoverSrc(project: ProjectItem): string {
  const safeUrl = isSafeHttpOrRelativeUrl(project.url) ? project.url : '';
  const youtubeId = safeUrl ? getYoutubeVideoId(safeUrl) : null;
  return (
    project.thumbnailUrl ||
    (youtubeId ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg` : '')
  ).trim();
}

function createOrbitParams(count: number): OrbitParams[] {
  const rings = count <= 4 ? 1 : count <= 9 ? 2 : 3;
  return Array.from({ length: count }, (_, i) => {
    const ringIndex = i % rings;
    const itemsInRing = Math.ceil((count - ringIndex) / rings);
    const posInRing = Math.floor(i / rings);

    const ringSpread = rings === 1 ? 0.55 : ringIndex / (rings - 1);
    const ringRatioX = 0.28 + ringSpread * 0.16; // 0.28 .. 0.44 of stage width
    const ringRatioY = 0.24 + ringSpread * 0.16; // 0.24 .. 0.40 of stage height

    // Golden-ratio stagger so icons never pile on top of each other
    const baseAngle =
      (posInRing / Math.max(1, itemsInRing)) * Math.PI * 2 + ringIndex * 0.9;
    const direction = ringIndex % 2 === 0 ? 1 : -1;
    const speed = direction * (0.14 + (ringIndex * 0.04) + (i % 3) * 0.015);

    return {
      ringRatioX,
      ringRatioY,
      baseAngle,
      speed,
      bobAmp: 4 + (i % 3) * 2.5,
      bobSpeed: 0.7 + (i % 4) * 0.18,
      tilt: (ringIndex - 1) * 0.12,
    };
  });
}

function createAmbientStars(count: number): StarDot[] {
  const palette = ['#10b981', '#0ea5e9', '#6366f1', '#94a3b8'];
  return Array.from({ length: count }, (_, i) => {
    // Deterministic pseudo-random distribution (no flicker on re-render)
    const sx = ((i * 73.137) % 94) + 3;
    const sy = ((i * 41.913) % 90) + 5;
    return {
      x: sx,
      y: sy,
      r: i % 5 === 0 ? 2 : i % 2 === 0 ? 1.4 : 1,
      alpha: 0.22 + ((i * 19) % 40) / 100,
      color: palette[i % palette.length],
    };
  });
}

interface OrbitIconThumbProps {
  project: ProjectItem;
  isGame: boolean;
  isSelected: boolean;
}

const OrbitIconThumb: React.FC<OrbitIconThumbProps> = ({
  project,
  isGame,
  isSelected,
}) => {
  const [failed, setFailed] = useState(false);
  const coverSrc = resolveCoverSrc(project);

  useEffect(() => {
    setFailed(false);
  }, [coverSrc]);

  return (
    <div
      className={`relative h-12 w-12 sm:h-14 sm:w-14 overflow-hidden rounded-2xl border-2 transition-all duration-300 ${
        isSelected
          ? 'border-emerald-500 ring-4 ring-emerald-400/35 shadow-[0_0_24px_rgba(16,185,129,0.45)]'
          : isGame
          ? 'border-sky-300/90 shadow-[0_6px_18px_rgba(14,165,233,0.22)] group-hover/star:border-sky-500 group-hover/star:shadow-[0_0_22px_rgba(14,165,233,0.4)]'
          : 'border-white shadow-[0_6px_18px_rgba(15,23,42,0.16)] ring-1 ring-emerald-300/70 group-hover/star:ring-emerald-500 group-hover/star:shadow-[0_0_22px_rgba(16,185,129,0.38)]'
      }`}
    >
      {coverSrc && !failed ? (
        <img
          src={coverSrc}
          alt={project.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center ${
            isGame
              ? 'bg-gradient-to-br from-sky-50 to-indigo-100 text-sky-600'
              : 'bg-gradient-to-br from-emerald-50 to-sky-100 text-emerald-700'
          }`}
        >
          {isGame ? (
            <Gamepad2 className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Globe className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
      )}
    </div>
  );
};

interface ZoomPreviewImageProps {
  project: ProjectItem;
  isGame: boolean;
}

const ZoomPreviewImage: React.FC<ZoomPreviewImageProps> = ({ project, isGame }) => {
  const [failed, setFailed] = useState(false);
  const coverSrc = resolveCoverSrc(project);

  useEffect(() => {
    setFailed(false);
  }, [coverSrc]);

  if (coverSrc && !failed) {
    return (
      <img
        src={coverSrc}
        alt={project.title}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    );
  }

  return (
    <div
      className={`flex h-full w-full items-center justify-center ${
        isGame
          ? 'bg-gradient-to-br from-sky-50 via-white to-indigo-100 text-sky-600'
          : 'bg-gradient-to-br from-emerald-50 via-white to-sky-100 text-emerald-700'
      }`}
    >
      {isGame ? (
        <Gamepad2 className="h-10 w-10" aria-hidden="true" />
      ) : (
        <Globe className="h-10 w-10" aria-hidden="true" />
      )}
    </div>
  );
};

export const UniverseProjectsStage: React.FC<UniverseProjectsStageProps> = ({
  projects,
  viewerPaused = false,
  compact = false,
  onExpandProject,
  onOpenFlash,
  onOpenAdminProjects,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [manualPaused, setManualPaused] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  const stageRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lineRefs = useRef<(SVGLineElement | null)[]>([]);
  const sizeRef = useRef({ width: 640, height: 380 });
  const elapsedRef = useRef(0);
  const selectedIdRef = useRef<string | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const applyPositionsRef = useRef<((t: number) => void) | null>(null);

  const orbitParams = useMemo(
    () => createOrbitParams(projects.length),
    [projects.length]
  );

  const ambientStars = useMemo(() => createAmbientStars(28), []);

  const selectedIndex = useMemo(() => {
    if (!selectedId) return -1;
    return projects.findIndex((p) => p.id === selectedId);
  }, [projects, selectedId]);

  const activeProject = selectedIndex >= 0 ? projects[selectedIndex] : null;

  useEffect(() => {
    selectedIdRef.current = selectedId;
    applyPositionsRef.current?.(elapsedRef.current);
  }, [selectedId]);

  useEffect(() => {
    hoveredIdRef.current = hoveredId;
    applyPositionsRef.current?.(elapsedRef.current);
  }, [hoveredId]);

  useEffect(() => {
    if (selectedId && !projects.some((p) => p.id === selectedId)) {
      setSelectedId(null);
    }
  }, [projects, selectedId]);

  // Pause orbiting completely when the tab is hidden
  useEffect(() => {
    const onVisibilityChange = () => setIsTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Pause orbiting completely when scrolled off-screen
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsInView(entry.isIntersecting);
      },
      { rootMargin: '80px 0px', threshold: 0 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Observe container dimensions so orbits stay perfectly contained on every screen
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      sizeRef.current = {
        width: el.clientWidth || 640,
        height: el.clientHeight || 380,
      };
      applyPositionsRef.current?.(elapsedRef.current);
    };
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Single 60fps requestAnimationFrame loop driving orbiting icons & constellation lines
  // directly via DOM transforms (zero React re-renders per frame).
  // Automatically stops when paused, scrolled off-screen, or tab is hidden.
  useEffect(() => {
    if (projects.length === 0) return;

    let rafId = 0;
    let lastTime = performance.now();

    const applyPositions = (t: number) => {
      const { width, height } = sizeRef.current;
      const cx = width / 2;
      const cy = height / 2;
      const hasZoom = Boolean(selectedIdRef.current);
      const compactRadiusScale = hasZoom ? 1.06 : 1;

      const coords: { x: number; y: number }[] = [];

      for (let i = 0; i < projects.length; i++) {
        const p = orbitParams[i];
        const node = nodeRefs.current[i];
        if (!p || !node) {
          coords.push({ x: cx, y: cy });
          continue;
        }

        const angle = p.baseAngle + t * p.speed;
        const rx = Math.max(96, width * p.ringRatioX * compactRadiusScale);
        const ry = Math.max(82, height * p.ringRatioY * compactRadiusScale);

        const rawX = Math.cos(angle) * rx;
        const rawY = Math.sin(angle) * ry;

        // Subtle orbital plane tilt + gentle vertical star float
        const cosTilt = Math.cos(p.tilt);
        const sinTilt = Math.sin(p.tilt);
        const tiltedX = rawX * cosTilt - rawY * sinTilt;
        const tiltedY = rawX * sinTilt + rawY * cosTilt;
        const bob = Math.sin(t * p.bobSpeed + p.baseAngle) * p.bobAmp;

        const maxPadX = Math.max(40, width / 2 - 42);
        const maxPadY = Math.max(40, height / 2 - 46);
        const x = cx + Math.max(-maxPadX, Math.min(maxPadX, tiltedX));
        const y = cy + Math.max(-maxPadY, Math.min(maxPadY, tiltedY + bob));

        coords.push({ x, y });

        // Depth factor: 0 (far/smaller) .. 1 (near/larger)
        const depth = (Math.sin(angle) + 1) / 2;
        const isThisSelected = projects[i].id === selectedIdRef.current;
        const isThisHovered = projects[i].id === hoveredIdRef.current;

        let scale = 0.64 + depth * 0.46; // 0.64 .. 1.10
        let opacity = 0.56 + depth * 0.44; // 0.56 .. 1.00
        let zIndex = Math.round(5 + depth * 20);

        if (hasZoom) {
          if (isThisSelected) {
            scale = 0.88;
            opacity = 0.35;
            zIndex = 8;
          } else {
            // Keep all other stars visibly orbiting, smaller/larger by depth
            scale = 0.56 + depth * 0.34;
            opacity = 0.58 + depth * 0.4;
            zIndex = Math.round(6 + depth * 18);
          }
        }

        if (isThisHovered) {
          scale = Math.max(scale * 1.12, 1.08);
          opacity = 1;
          zIndex = 34;
        }

        node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
        node.style.opacity = opacity.toFixed(3);
        node.style.zIndex = String(zIndex);
      }

      // Connect each star to the next star along a delicate faint constellation web
      for (let i = 0; i < projects.length; i++) {
        const line = lineRefs.current[i];
        if (!line) continue;
        const nextIdx = (i + 1) % projects.length;
        const a = coords[i];
        const b = coords[nextIdx];
        if (a && b && projects.length > 1) {
          line.setAttribute('x1', a.x.toFixed(1));
          line.setAttribute('y1', a.y.toFixed(1));
          line.setAttribute('x2', b.x.toFixed(1));
          line.setAttribute('y2', b.y.toFixed(1));
        }
      }
    };

    applyPositionsRef.current = applyPositions;

    // Place stars immediately on first paint / state change
    applyPositions(elapsedRef.current);

    const shouldAnimate = !viewerPaused && !manualPaused && isInView && isTabVisible;
    if (!shouldAnimate) {
      return () => {
        applyPositionsRef.current = null;
      };
    }

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsedRef.current += dt;
      applyPositions(elapsedRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      applyPositionsRef.current = null;
    };
  }, [projects, orbitParams, viewerPaused, manualPaused, isInView, isTabVisible]);

  const handleSelectProject = (project: ProjectItem) => {
    setSelectedId((prev) => (prev === project.id ? null : project.id));
    void trackAnalyticsEvent('project_open', project.title || 'Projeto');
  };

  const handleCycleSelected = (direction: -1 | 1) => {
    if (projects.length === 0) return;
    const nextIdx =
      selectedIndex < 0
        ? 0
        : (selectedIndex + direction + projects.length) % projects.length;
    const nextProject = projects[nextIdx];
    setSelectedId(nextProject.id);
    void trackAnalyticsEvent('project_open', nextProject.title || 'Projeto');
  };

  if (projects.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-7 text-center">
        <p className="text-sm text-zinc-600">Nenhum link postado ainda</p>
        <button
          type="button"
          onClick={onOpenAdminProjects}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          Postar link
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Compact Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-700">
          <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-zinc-900">
              {projects.length} {projects.length === 1 ? 'projeto' : 'projetos'}
            </strong>{' '}
            <span className="text-zinc-500">
              em órbita · clique em qualquer ícone para dar zoom
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setManualPaused((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950 whitespace-nowrap shrink-0"
            title={manualPaused ? 'Retomar movimento do universo' : 'Pausar movimento do universo'}
            aria-label={manualPaused ? 'Retomar movimento do universo' : 'Pausar movimento do universo'}
          >
            {manualPaused ? (
              <>
                <Play className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span className="hidden sm:inline">Girar</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                <span className="hidden sm:inline">Pausar</span>
              </>
            )}
          </button>

          {onOpenFlash && (
            <button
              type="button"
              onClick={() => onOpenFlash(activeProject ?? projects[0])}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 text-xs font-medium text-emerald-800 transition-colors hover:border-emerald-600 hover:bg-emerald-600 hover:text-white whitespace-nowrap shrink-0"
              title="Assistir apresentação Flash Cinema com música de suspense"
            >
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Flash Cinema</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAdminProjects}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950"
            title="Entrar com senha para postar ou editar projetos"
            aria-label="Entrar com senha para postar ou editar projetos"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Compact Universe Stage */}
      <div
        ref={stageRef}
        aria-label="Universo interativo de miniaturas dos projetos"
        className={`relative w-full overflow-hidden rounded-2xl border border-zinc-200 bg-[radial-gradient(ellipse_at_center,rgba(236,253,245,0.65)_0%,rgba(240,249,255,0.55)_42%,rgba(255,255,255,0.98)_78%)] select-none [contain:layout_style_paint] ${
          compact ? 'h-[268px] sm:h-[305px]' : 'h-[360px] sm:h-[410px]'
        }`}
      >
        {/* Subtle Celestial Orbit Rings & Ambient Stars */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <ellipse
            cx="50%"
            cy="50%"
            rx="28%"
            ry="24%"
            fill="none"
            stroke="rgba(16,185,129,0.16)"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <ellipse
            cx="50%"
            cy="50%"
            rx="38%"
            ry="33%"
            fill="none"
            stroke="rgba(14,165,233,0.15)"
            strokeWidth="1"
            strokeDasharray="3 7"
          />
          <ellipse
            cx="50%"
            cy="50%"
            rx="46%"
            ry="41%"
            fill="none"
            stroke="rgba(99,102,241,0.11)"
            strokeWidth="1"
          />

          {ambientStars.map((star, idx) => (
            <circle
              key={`ambient-star-${idx}`}
              cx={`${star.x}%`}
              cy={`${star.y}%`}
              r={star.r}
              fill={star.color}
              opacity={star.alpha}
            />
          ))}

          {/* Faint Constellation Links Connecting Orbiting Projects */}
          {projects.map((p, idx) => (
            <line
              key={`constellation-line-${p.id}`}
              ref={(el) => {
                lineRefs.current[idx] = el;
              }}
              stroke="rgba(16,185,129,0.16)"
              strokeWidth="1"
            />
          ))}
        </svg>

        {/* Orbiting Central Core Halo */}
        {!activeProject && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-emerald-200/80 bg-white/95 shadow-[0_0_24px_rgba(16,185,129,0.16)]">
              <Sparkles className="h-6 w-6 text-emerald-600" aria-hidden="true" />
            </div>
            <span className="mt-1.5 rounded-full border border-zinc-200/70 bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
              Universo
            </span>
          </div>
        )}

        {/* Orbiting Project Star Icons (Always Moving!) */}
        {projects.map((project, idx) => {
          const isGame = isGameProject(project);
          const isSelected = project.id === selectedId;
          return (
            <button
              key={`star-node-${project.id}`}
              ref={(el) => {
                nodeRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => handleSelectProject(project)}
              onMouseEnter={() => setHoveredId(project.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === project.id ? null : prev))}
              aria-label={`Dar zoom em ${project.title}`}
              aria-pressed={isSelected}
              title={project.title}
              style={{
                left: 0,
                top: 0,
                willChange: 'transform, opacity',
              }}
              className="group/star absolute flex w-[84px] sm:w-[96px] flex-col items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl"
            >
              <OrbitIconThumb
                project={project}
                isGame={isGame}
                isSelected={isSelected}
              />
              <span
                className={`max-w-full truncate rounded-md border px-1.5 py-0.5 text-[9.5px] sm:text-[10px] font-semibold leading-tight shadow-sm ${
                  isSelected
                    ? 'border-emerald-400 bg-emerald-600 text-white'
                    : isGame
                    ? 'border-sky-200/90 bg-white/95 text-sky-900 group-hover/star:bg-sky-600 group-hover/star:text-white group-hover/star:border-sky-600'
                    : 'border-zinc-200/90 bg-white/95 text-zinc-800 group-hover/star:bg-zinc-900 group-hover/star:text-white group-hover/star:border-zinc-900'
                }`}
              >
                {project.title}
              </span>
            </button>
          );
        })}

        {/* Zoomed Active Project Card (Other Icons Keep Orbiting Around It!) */}
        {activeProject && (
          <div
            key={`zoom-card-${activeProject.id}`}
            role="dialog"
            aria-label={`Projeto em destaque: ${activeProject.title}`}
            className={`absolute left-1/2 top-1/2 z-40 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-[0_20px_50px_rgba(15,23,42,0.18)] transition-all duration-300 animate-[universe-zoom_280ms_cubic-bezier(0.22,1,0.36,1)] ${
              compact ? 'w-[242px] sm:w-[295px]' : 'w-[262px] sm:w-[330px]'
            }`}
          >
            {/* Preview Media */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-zinc-100">
              <ZoomPreviewImage
                project={activeProject}
                isGame={isGameProject(activeProject)}
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/55 to-transparent" />

              <span className="absolute left-2.5 top-2.5 rounded-md border border-white/60 bg-white/95 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-zinc-800 shadow-sm">
                {selectedIndex + 1}/{projects.length}
              </span>

              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Fechar zoom do projeto"
                title="Fechar zoom"
                className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/70 bg-white/95 text-zinc-700 shadow-sm transition-colors hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <p className="absolute bottom-2 left-2.5 right-2.5 truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-white drop-shadow">
                {activeProject.category || 'Projeto'}
              </p>
            </div>

            {/* Info & Controls */}
            <div className="space-y-2.5 p-3">
              <div>
                <h3 className="font-display text-sm sm:text-[15px] font-bold leading-snug text-zinc-900 truncate">
                  {activeProject.title}
                </h3>
                {activeProject.description && (
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-600">
                    {activeProject.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {projects.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCycleSelected(-1)}
                      aria-label="Projeto anterior no zoom"
                      title="Anterior"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCycleSelected(1)}
                      aria-label="Próximo projeto no zoom"
                      title="Próximo"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => onExpandProject(activeProject)}
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                >
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Abrir maior</span>
                </button>

                {isSafeHttpOrRelativeUrl(activeProject.url) && (
                  <a
                    href={activeProject.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Visitar ${activeProject.title}`}
                    aria-label={`Visitar ${activeProject.title}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
