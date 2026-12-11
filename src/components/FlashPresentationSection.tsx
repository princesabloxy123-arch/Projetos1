import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Maximize2,
  MessageSquare,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type CinemaScoreMood, resolveProjectBookEntry } from '../data/projectBookData';
import type { ProjectItem } from '../types';
import { CinemaSoundtrackEngine } from '../utils/cinemaAudio';
import { getDisplayHost, isSafeHttpOrRelativeUrl } from '../utils/video';

interface FlashPresentationSectionProps {
  projects: ProjectItem[];
  selectedProjectId?: string | null;
  openSignal?: number;
  viewerPaused?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  onExpandProject: (project: ProjectItem) => void;
  onStartChatWithProject: (projectTitle: string) => void;
}

interface FlashScene {
  label: string;
  headline: string;
  body: string;
  secondary?: string;
  imageSrc: string;
}

const SCENE_DURATION_MS = 5600;

const MOOD_LABELS: Record<CinemaScoreMood, string> = {
  'sci-fi-suspense': 'Suspense Sci-Fi',
  'cyber-thriller': 'Thriller Cibernético',
  'epic-prestige': 'Épico Orquestral',
  'high-stakes': 'Alta Tensão',
  'tactical-action': 'Ação Tática',
};

export const FlashPresentationSection: React.FC<FlashPresentationSectionProps> = ({
  projects,
  selectedProjectId,
  openSignal = 0,
  viewerPaused = false,
  onPlayingChange,
  onExpandProject,
  onStartChatWithProject,
}) => {
  const visibleProjects = useMemo(
    () =>
      projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [projects]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.55);
  const [imgFailedMap, setImgFailedMap] = useState<Record<string, boolean>>({});
  const sectionRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<CinemaSoundtrackEngine | null>(null);
  const lastHandledSignalRef = useRef(0);
  const mutedRef = useRef(isMuted);
  const volumeRef = useRef(volume);
  mutedRef.current = isMuted;
  volumeRef.current = volume;

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new CinemaSoundtrackEngine();
    }
    return engineRef.current;
  }, []);

  useEffect(() => {
    if (activeIndex >= visibleProjects.length && visibleProjects.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, visibleProjects.length]);

  const activeProject = visibleProjects[activeIndex] ?? visibleProjects[0];

  const activeBook = useMemo(
    () => (activeProject ? resolveProjectBookEntry(activeProject) : null),
    [activeProject]
  );

  const scenes = useMemo<FlashScene[]>(() => {
    if (!activeProject || !activeBook) return [];
    const primaryCover = activeProject.thumbnailUrl || activeBook.image;
    const secondaryCover = activeBook.artworkImage || primaryCover;

    return [
      {
        label: 'Cena 01 · Abertura',
        headline: activeProject.title,
        body: activeBook.flashTagline,
        secondary: activeBook.subtitle,
        imageSrc: primaryCover,
      },
      {
        label: 'Cena 02 · O Que Há de Melhor',
        headline: 'Diferenciais em Produção',
        body: activeBook.highlights[0] ?? activeBook.summary,
        secondary: activeBook.highlights[1],
        imageSrc: secondaryCover,
      },
      {
        label: 'Cena 03 · Passo a Passo',
        headline: 'Como Funciona na Prática',
        body: activeBook.steps[0] ?? activeBook.summary,
        secondary: activeBook.steps[1],
        imageSrc: primaryCover,
      },
      {
        label: 'Cena 04 · Oportunidades',
        headline: 'Potencial de Negócio e Escala',
        body: activeBook.opportunities[0] ?? activeBook.summary,
        secondary: activeBook.opportunities[1],
        imageSrc: secondaryCover,
      },
    ];
  }, [activeBook, activeProject]);

  // Stop audio cleanly on unmount or when a modal/lightbox or floating flash opens
  useEffect(() => {
    if (viewerPaused && isPlaying) {
      setIsPlaying(false);
      engineRef.current?.stop();
    }
  }, [viewerPaused, isPlaying]);

  useEffect(() => {
    onPlayingChange?.(isPlaying);
  }, [isPlaying, onPlayingChange]);

  useEffect(() => {
    return () => {
      engineRef.current?.stop();
    };
  }, []);

  // Sync mute & volume with audio engine
  useEffect(() => {
    engineRef.current?.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    engineRef.current?.setVolume(volume);
  }, [volume]);

  // Respond to external "Flash" clicks from miniature cards, center cards or book
  useEffect(() => {
    if (!openSignal || openSignal === lastHandledSignalRef.current || visibleProjects.length === 0) {
      return;
    }
    lastHandledSignalRef.current = openSignal;

    const targetIdx = selectedProjectId
      ? visibleProjects.findIndex((p) => p.id === selectedProjectId)
      : 0;
    const resolvedIdx = targetIdx >= 0 ? targetIdx : 0;
    const targetProject = visibleProjects[resolvedIdx];
    const targetBook = resolveProjectBookEntry(targetProject);

    setActiveIndex(resolvedIdx);
    setSceneIndex(0);
    setIsPlaying(true);

    const engine = getEngine();
    engine.setMuted(mutedRef.current);
    engine.setVolume(volumeRef.current);
    engine.start(targetBook.cinemaMood);
    engine.playMovementCue(resolvedIdx, targetBook.cinemaMood, 'project');

    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [openSignal, selectedProjectId, visibleProjects, getEngine]);

  const sceneIndexRef = useRef(sceneIndex);
  const activeIndexRef = useRef(activeIndex);
  sceneIndexRef.current = sceneIndex;
  activeIndexRef.current = activeIndex;

  // Advance scenes and automatically move through all visible projects while playing
  useEffect(() => {
    if (!isPlaying || scenes.length === 0 || visibleProjects.length === 0) return;

    const timer = window.setInterval(() => {
      const currScene = sceneIndexRef.current;
      const currProjIdx = activeIndexRef.current;

      if (currScene + 1 < scenes.length) {
        const currProj = visibleProjects[currProjIdx] ?? visibleProjects[0];
        const currBook = resolveProjectBookEntry(currProj);
        setSceneIndex(currScene + 1);
        getEngine().playMovementCue(currProjIdx, currBook.cinemaMood, 'slide');
      } else {
        const nextProjIdx = (currProjIdx + 1) % visibleProjects.length;
        const nextProj = visibleProjects[nextProjIdx] ?? visibleProjects[0];
        const nextBook = resolveProjectBookEntry(nextProj);
        setActiveIndex(nextProjIdx);
        setSceneIndex(0);
        getEngine().playMovementCue(nextProjIdx, nextBook.cinemaMood, 'project');
      }
    }, SCENE_DURATION_MS);

    return () => window.clearInterval(timer);
  }, [isPlaying, scenes.length, visibleProjects, getEngine]);

  const selectProjectAt = useCallback(
    (nextIdx: number) => {
      if (visibleProjects.length === 0) return;
      const bounded = ((nextIdx % visibleProjects.length) + visibleProjects.length) % visibleProjects.length;
      setActiveIndex(bounded);
      setSceneIndex(0);

      if (isPlaying) {
        const nextProj = visibleProjects[bounded];
        const nextBook = resolveProjectBookEntry(nextProj);
        getEngine().playMovementCue(bounded, nextBook.cinemaMood, 'project');
      }
    },
    [visibleProjects, isPlaying, getEngine]
  );

  const togglePlayback = () => {
    if (!activeBook) return;
    if (isPlaying) {
      setIsPlaying(false);
      engineRef.current?.stop();
    } else {
      setIsPlaying(true);
      const engine = getEngine();
      engine.setMuted(isMuted);
      engine.setVolume(volume);
      engine.start(activeBook.cinemaMood);
    }
  };

  const scrollRail = (dir: 'left' | 'right') => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir === 'right' ? 280 : -280,
      behavior: 'smooth',
    });
  };

  if (visibleProjects.length === 0 || !activeProject || !activeBook) {
    return null;
  }

  const currentScene = scenes[sceneIndex] ?? scenes[0];
  const safeUrl = isSafeHttpOrRelativeUrl(activeProject.url)
    ? activeProject.url
    : 'https://example.com';
  const host = getDisplayHost(safeUrl);
  const imageKey = `${activeProject.id}-${sceneIndex}`;
  const isImgFailed = Boolean(imgFailedMap[imageKey]);
  const audioActive = isPlaying && !isMuted;

  return (
    <section
      id="flash-cinema"
      ref={sectionRef}
      aria-label="Aba Flash Cinema de apresentação dos projetos com trilha sonora"
      className="space-y-5 rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-5 sm:p-7"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-zinc-800/80 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-emerald-400">
            <Film className="h-3.5 w-3.5" />
            <span>Aba Flash Cinema · Apresentação em Movimento</span>
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
            Apresentação cinematográfica com trilha de suspense
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-300">
            Selecione qualquer projeto abaixo e aperte play para assistir às 4 cenas animadas da
            capa real com trilha sonora cinematográfica exclusiva.
          </p>
        </div>

        {/* Audio Status Strip */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2 self-start lg:self-auto">
          <Music className="h-4 w-4 text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-zinc-100 truncate">
              {activeBook.cinemaTrackTitle}
            </p>
            <p className="font-mono text-[10px] text-zinc-400">
              {MOOD_LABELS[activeBook.cinemaMood]}
            </p>
          </div>
          {audioActive && (
            <div className="ml-2 flex h-4 items-end gap-0.5" aria-hidden="true">
              <span className="h-full w-0.5 rounded-full bg-emerald-400 animate-eq-bar" />
              <span
                className="h-full w-0.5 rounded-full bg-emerald-400 animate-eq-bar"
                style={{ animationDelay: '0.18s' }}
              />
              <span
                className="h-full w-0.5 rounded-full bg-emerald-400 animate-eq-bar"
                style={{ animationDelay: '0.35s' }}
              />
              <span
                className="h-full w-0.5 rounded-full bg-emerald-400 animate-eq-bar"
                style={{ animationDelay: '0.52s' }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Project Selector Strip with Miniature Cover Photos */}
      <div className="relative flex items-center gap-2">
        <button
          type="button"
          onClick={() => scrollRail('left')}
          aria-label="Rolar projetos do Flash para a esquerda"
          className="hidden sm:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div
          ref={railRef}
          className="showcase-scroll flex flex-1 gap-2.5 overflow-x-auto py-1"
        >
          {visibleProjects.map((proj, idx) => {
            const active = idx === activeIndex;
            const projBook = resolveProjectBookEntry(proj);
            const thumb = proj.thumbnailUrl || projBook.image;

            return (
              <button
                key={`flash-tab-${proj.id}`}
                type="button"
                onClick={() => selectProjectAt(idx)}
                className={`group flex w-[180px] shrink-0 items-center gap-2.5 rounded-xl border p-1.5 text-left transition-colors ${
                  active
                    ? 'border-emerald-500/60 bg-emerald-950/35 text-white'
                    : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                <div className="h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
                  <img
                    src={thumb}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block font-mono text-[10px] text-emerald-400 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="block truncate text-xs font-semibold">
                    {proj.title}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => scrollRail('right')}
          aria-label="Rolar projetos do Flash para a direita"
          className="hidden sm:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Main Cinema Stage + Director Console */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Cinema Movie Frame */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 lg:col-span-7">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
            {!isImgFailed && currentScene?.imageSrc ? (
              <img
                key={`${activeProject.id}-scene-${sceneIndex}-${isPlaying ? 'run' : 'idle'}`}
                src={currentScene.imageSrc}
                alt={`Flash Cinema ${activeProject.title} — ${currentScene.label}`}
                referrerPolicy="no-referrer"
                onError={() =>
                  setImgFailedMap((prev) => ({ ...prev, [imageKey]: true }))
                }
                className={`h-full w-full object-cover object-top ${
                  isPlaying
                    ? sceneIndex % 2 === 0
                      ? 'animate-kenburns-a'
                      : 'animate-kenburns-b'
                    : 'scale-100'
                }`}
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 p-6 text-center">
                <Film className="mb-2 h-8 w-8 text-emerald-400" />
                <p className="font-display text-lg font-semibold text-white">
                  {activeProject.title}
                </p>
                <p className="mt-1 font-mono text-xs text-zinc-400">{host}</p>
              </div>
            )}

            {/* Cinematic vignette & caption scrim */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/25" />

            {/* Top frame metadata */}
            <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
              <span className="rounded-md border border-white/15 bg-zinc-950/85 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-300 backdrop-blur-sm">
                {currentScene.label}
              </span>
              <span className="rounded-md border border-white/10 bg-zinc-950/80 px-2.5 py-1 font-mono text-[10px] text-zinc-300 backdrop-blur-sm truncate max-w-[55%]">
                {host}
              </span>
            </div>

            {/* Center Start Overlay when paused */}
            {!isPlaying && (
              <div className="absolute inset-0 z-20 flex items-center justify-center">
                <button
                  type="button"
                  onClick={togglePlayback}
                  className="inline-flex items-center gap-2.5 rounded-xl border border-emerald-400/50 bg-zinc-950/90 px-5 py-3 text-sm font-semibold text-white shadow-2xl backdrop-blur-sm transition-transform hover:scale-105 hover:border-emerald-400 hover:bg-emerald-950/80 whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-emerald-400 text-emerald-400" />
                  <span>Iniciar Flash com Música de Suspense</span>
                </button>
              </div>
            )}

            {/* Bottom Theatrical Subtitle / Headline */}
            <div className="absolute bottom-3 left-3 right-3 z-10 space-y-1.5 sm:bottom-4 sm:left-5 sm:right-5">
              <h3 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
                {currentScene.headline}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-zinc-200 line-clamp-2">
                {currentScene.body}
              </p>
              {currentScene.secondary && (
                <p className="hidden sm:block text-xs text-emerald-300/90 line-clamp-1">
                  {currentScene.secondary}
                </p>
              )}
            </div>
          </div>

          {/* 4-Scene Timeline Bar */}
          <div className="grid grid-cols-4 gap-1.5 border-t border-zinc-800 bg-zinc-950 p-2.5">
            {scenes.map((sc, sIdx) => {
              const isCurrent = sIdx === sceneIndex;
              return (
                <button
                  key={`scene-bar-${sIdx}`}
                  type="button"
                  onClick={() => setSceneIndex(sIdx)}
                  className="group flex flex-col gap-1 text-left"
                >
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCurrent
                          ? 'w-full bg-emerald-400'
                          : sIdx < sceneIndex
                          ? 'w-full bg-emerald-700'
                          : 'w-0 bg-zinc-700 group-hover:w-1/2'
                      }`}
                    />
                  </div>
                  <span
                    className={`truncate font-mono text-[10px] ${
                      isCurrent ? 'text-emerald-300' : 'text-zinc-500 group-hover:text-zinc-300'
                    }`}
                  >
                    {sc.label.replace('Cena ', '')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Soundtrack & Playback Console */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-800/90 bg-zinc-950/75 p-4 sm:p-5 lg:col-span-5">
          <div className="space-y-4">
            {/* Project Meta */}
            <div className="space-y-1 border-b border-zinc-800/80 pb-3">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                <span className="font-mono text-emerald-400 tabular-nums">
                  Projeto {String(activeIndex + 1).padStart(2, '0')} de{' '}
                  {String(visibleProjects.length).padStart(2, '0')}
                </span>
                <span>{activeProject.category}</span>
              </div>
              <h3 className="font-display text-xl font-bold text-white">
                {activeProject.title}
              </h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                {activeBook.subtitle}
              </p>
            </div>

            {/* Audio & Transport Controls */}
            <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={togglePlayback}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isPlaying
                      ? 'bg-zinc-100 text-zinc-950 hover:bg-white'
                      : 'bg-emerald-600 text-white hover:bg-emerald-500'
                  }`}
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pausar Flash</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Tocar Flash + Música</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => selectProjectAt(activeIndex - 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
                    title="Projeto anterior"
                    aria-label="Projeto anterior no Flash"
                  >
                    <SkipBack className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectProjectAt(activeIndex + 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
                    title="Próximo projeto"
                    aria-label="Próximo projeto no Flash"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Volume & Mute Row */}
              <div className="flex items-center gap-2.5 border-t border-zinc-800/80 pt-2.5">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    isMuted
                      ? 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-300'
                      : 'border-emerald-500/35 bg-emerald-950/35 text-emerald-300 hover:text-white'
                  }`}
                  title={isMuted ? 'Ativar som da trilha' : 'Silenciar trilha'}
                  aria-label={isMuted ? 'Ativar som da trilha' : 'Silenciar trilha'}
                >
                  {isMuted ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>

                <label className="flex flex-1 items-center gap-2 text-[11px] text-zinc-400">
                  <span className="shrink-0">Trilha</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={isMuted ? 0 : Math.round(volume * 100)}
                    onChange={(e) => {
                      const next = Number(e.target.value) / 100;
                      setVolume(next);
                      if (next > 0 && isMuted) {
                        setIsMuted(false);
                      }
                    }}
                    aria-label="Volume da trilha sonora"
                    className="h-1.5 w-full cursor-pointer accent-emerald-500"
                  />
                  <span className="w-8 text-right font-mono tabular-nums text-zinc-300">
                    {isMuted ? '0%' : `${Math.round(volume * 100)}%`}
                  </span>
                </label>
              </div>
            </div>

            {/* Active Scene Story Details */}
            <div className="space-y-2 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3.5">
              <p className="font-mono text-[11px] font-medium text-emerald-400">
                {currentScene.label}
              </p>
              <p className="text-sm font-semibold text-white">{currentScene.headline}</p>
              <p className="text-xs leading-relaxed text-zinc-300">{currentScene.body}</p>
              {currentScene.secondary && (
                <p className="text-xs leading-relaxed text-zinc-400">
                  {currentScene.secondary}
                </p>
              )}
            </div>
          </div>

          {/* Direct Action Links */}
          <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800/80 pt-3">
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Visitar Site</span>
            </a>

            <button
              type="button"
              onClick={() => onExpandProject(activeProject)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Tela Grande</span>
            </button>

            <button
              type="button"
              onClick={() => onStartChatWithProject(activeProject.title)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-950/30 px-3.5 py-2 text-xs font-medium text-emerald-300 transition-colors hover:border-emerald-400 hover:text-white whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Falar no Chat</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
