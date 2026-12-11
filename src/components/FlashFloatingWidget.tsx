import { Film } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { resolveProjectBookEntry } from '../data/projectBookData';
import type { ProjectItem } from '../types';
import { getDisplayHost, isSafeHttpOrRelativeUrl } from '../utils/video';

interface FlashFloatingWidgetProps {
  projects: ProjectItem[];
  selectedProjectId?: string | null;
  openSignal?: number;
  viewerPaused?: boolean;
}

const STEP_DURATION_MS = 2600;

export const FlashFloatingWidget: React.FC<FlashFloatingWidgetProps> = ({
  projects,
  selectedProjectId,
  openSignal = 0,
  viewerPaused = false,
}) => {
  const visibleProjects = useMemo(
    () =>
      projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [projects]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [scenePhase, setScenePhase] = useState<0 | 1>(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const lastOpenSignalRef = useRef(0);
  const activeIndexRef = useRef(activeIndex);
  const scenePhaseRef = useRef(scenePhase);

  activeIndexRef.current = activeIndex;
  scenePhaseRef.current = scenePhase;

  const isPlaying = !viewerPaused;

  // Clamp index if projects list changes
  useEffect(() => {
    if (activeIndex >= visibleProjects.length && visibleProjects.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, visibleProjects.length]);

  // Respond to external "Flash" triggers by jumping to the chosen project
  useEffect(() => {
    if (
      !openSignal ||
      openSignal === lastOpenSignalRef.current ||
      visibleProjects.length === 0
    ) {
      return;
    }
    lastOpenSignalRef.current = openSignal;
    const foundIdx = selectedProjectId
      ? visibleProjects.findIndex((p) => p.id === selectedProjectId)
      : 0;
    const resolvedIdx = foundIdx >= 0 ? foundIdx : 0;
    setActiveIndex(resolvedIdx);
    setScenePhase(0);
  }, [openSignal, selectedProjectId, visibleProjects]);

  // Continuous movement loop across ALL visible projects
  useEffect(() => {
    if (!isPlaying || visibleProjects.length === 0) return;

    const timer = window.setInterval(() => {
      const currentIdx = activeIndexRef.current;
      const currentPhase = scenePhaseRef.current;

      if (currentPhase === 0) {
        setScenePhase(1);
      } else {
        const nextIdx = (currentIdx + 1) % visibleProjects.length;
        setActiveIndex(nextIdx);
        setScenePhase(0);
      }
    }, STEP_DURATION_MS);

    return () => window.clearInterval(timer);
  }, [isPlaying, visibleProjects.length]);

  if (visibleProjects.length === 0) return null;

  const activeProject = visibleProjects[activeIndex] ?? visibleProjects[0];
  const activeBook = resolveProjectBookEntry(activeProject);
  const safeUrl = isSafeHttpOrRelativeUrl(activeProject.url)
    ? activeProject.url
    : 'https://example.com';
  const host = getDisplayHost(safeUrl);

  const coverImage =
    scenePhase === 0
      ? activeProject.thumbnailUrl || activeBook.image
      : activeBook.artworkImage || activeProject.thumbnailUrl || activeBook.image;

  const imageKey = `${activeProject.id}-${scenePhase}`;
  const hasImageFailure = Boolean(failedImages[imageKey]);

  return (
    <aside
      aria-label="Flash Flutuante dos Projetos"
      className="pointer-events-none fixed bottom-[68px] right-2.5 sm:right-4 z-30 flex w-[238px] sm:w-[274px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-transparent"
    >
      {/* Progress line */}
      <div className="h-0.5 w-full bg-transparent overflow-hidden">
        {isPlaying && (
          <div
            key={`progress-${activeProject.id}-${scenePhase}`}
            className="h-full w-full bg-emerald-400 animate-flash-progress"
            style={{ animationDuration: `${STEP_DURATION_MS}ms` }}
          />
        )}
      </div>

      {/* Minimal Header — transparent background, zero buttons */}
      <div className="flex items-center justify-between gap-2 bg-transparent px-2.5 py-1.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Film className="h-3 w-3 text-emerald-400 shrink-0" />
          <span className="font-display text-[11px] font-semibold text-white truncate">
            Flash
          </span>
        </div>

        <span className="font-mono text-[10px] tabular-nums text-emerald-300 shrink-0">
          {String(activeIndex + 1).padStart(2, '0')}/
          {String(visibleProjects.length).padStart(2, '0')}
        </span>
      </div>

      {/* Crisp Full-Contrast Moving Flash Stage */}
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-zinc-900 shadow-2xl">
        <div
          key={imageKey}
          className="absolute inset-0 animate-flash-stage-enter"
        >
          {coverImage && !hasImageFailure ? (
            <img
              src={coverImage}
              alt={activeProject.title}
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedImages((prev) => ({ ...prev, [imageKey]: true }))
              }
              className={`h-full w-full object-cover ${
                scenePhase === 0 ? 'animate-kenburns-a' : 'animate-kenburns-b'
              }`}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-800 to-emerald-950/60 p-3 text-center">
              <span className="font-display text-base font-bold text-white/90">
                {activeProject.title}
              </span>
              <span className="mt-0.5 font-mono text-[10px] text-emerald-300/85">
                {host}
              </span>
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/55 to-zinc-950/10" />

          <div className="absolute inset-x-0 bottom-0 p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-wider text-emerald-300/95 truncate">
              {scenePhase === 0 ? host : 'Em Destaque'}
            </p>
            <h3 className="mt-0.5 font-display text-sm font-bold leading-snug text-white line-clamp-1">
              {activeProject.title}
            </h3>
            <p className="mt-0.5 text-[11px] leading-snug text-zinc-200/95 line-clamp-2">
              {scenePhase === 0
                ? activeBook.flashTagline
                : activeBook.highlights[0] ?? activeBook.summary}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
