import { Plus } from 'lucide-react';
import React, { useMemo } from 'react';
import type { PortfolioConfig, ProjectItem } from '../types';
import { parseVideoSource } from '../utils/video';
import { VercelPreviewCard } from './VercelPreviewCard';

interface ProjectColumnProps {
  id: string;
  side: 'left' | 'right';
  config: PortfolioConfig;
  onExpandProject: (project: ProjectItem) => void;
  onOpenAdminProjects: () => void;
}

export const ProjectColumn: React.FC<ProjectColumnProps> = ({
  id,
  side,
  config,
  onExpandProject,
  onOpenAdminProjects,
}) => {

  const sideProjects = useMemo(
    () =>
      config.projects
        .filter((p) => p.visible && (p.side === 'both' || p.side === side))
        .sort((a, b) => a.order - b.order),
    [config.projects, side]
  );

  // Build clean items: posted project links + optional small mirrored copy of the central video
  const railItems = useMemo(() => {
    const items: ProjectItem[] = [...sideProjects];
    if (config.mirrorVideoOnSides) {
      const parsed = parseVideoSource(config.videoUrl);
      const hasVideo = parsed.kind !== 'none';
      items.unshift({
        id: `__mirror-video-${side}`,
        title: config.videoTitle || 'Apresentação',
        url: hasVideo ? config.videoUrl : '#apresentacao',
        side,
        category: 'Vídeo',
        description: '',
        thumbnailUrl: config.videoPoster,
        previewMode: hasVideo ? 'live' : 'poster',
        visible: true,
        order: 0,
      });
    }
    return items;
  }, [sideProjects, config.mirrorVideoOnSides, config.videoUrl, config.videoTitle, config.videoPoster, side]);

  const marqueeItems = useMemo(() => {
    if (railItems.length === 0) return [];
    if (railItems.length === 1) {
      return [...railItems, ...railItems, ...railItems];
    }
    if (railItems.length === 2) {
      return [...railItems, ...railItems];
    }
    return railItems;
  }, [railItems]);

  const durationSeconds = Math.max(18, marqueeItems.length * 7);

  return (
    <section id={id} className="flex flex-col gap-2">
      {/* Only the + icon button at the top */}
      <div className="flex items-center justify-end px-0.5">
        <button
          type="button"
          onClick={onOpenAdminProjects}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white"
          title="Adicionar projeto ou link"
          aria-label="Adicionar projeto ou link"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Small Moving Vertical Marquee (Bottom -> Top) */}
      {marqueeItems.length > 0 ? (
        <div className="marquee-container relative h-[220px] sm:h-[460px] md:h-[520px] xl:h-[580px] overflow-hidden rounded-xl border border-zinc-800/70 bg-zinc-950/60 px-1.5 sm:px-2">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b from-[#09090B] to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-6 bg-gradient-to-t from-[#09090B] to-transparent" />

          <div
            className="animate-vertical-marquee flex flex-col"
            style={{ ['--marquee-duration' as string]: `${durationSeconds}s` }}
          >
            <div className="flex flex-col gap-3 pb-3">
              {marqueeItems.map((item, idx) => (
                <SideMiniCard
                  key={`a-${item.id}-${idx}`}
                  item={item}
                  onExpand={onExpandProject}
                />
              ))}
            </div>
            <div className="flex flex-col gap-3 pb-3" aria-hidden="true">
              {marqueeItems.map((item, idx) => (
                <SideMiniCard
                  key={`b-${item.id}-${idx}`}
                  item={item}
                  onExpand={onExpandProject}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-5 text-center">
          <p className="text-xs text-zinc-400">Nenhum link postado</p>
          <button
            type="button"
            onClick={onOpenAdminProjects}
            className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-white"
          >
            Postar link
          </button>
        </div>
      )}
    </section>
  );
};

interface SideMiniCardProps {
  item: ProjectItem;
  onExpand: (project: ProjectItem) => void;
}

export const SideMiniCard: React.FC<SideMiniCardProps> = ({ item, onExpand }) => {
  const isVideoMirror = item.id.startsWith('__mirror-video-');
  const parsedVideo = parseVideoSource(item.url);

  // If this is the small mirrored copy of the central video, render a clean silent looping mini-video or poster
  if (isVideoMirror) {
    return (
      <article className="group rounded-lg border border-zinc-800/90 bg-zinc-900/70 overflow-hidden transition-colors hover:border-zinc-600">
        <div className="relative aspect-video w-full bg-zinc-950 overflow-hidden">
          {parsedVideo.kind === 'direct' ? (
            <video
              src={parsedVideo.src}
              poster={item.thumbnailUrl || undefined}
              muted
              loop
              autoPlay
              playsInline
              className="h-full w-full object-cover"
            />
          ) : parsedVideo.kind === 'youtube' || parsedVideo.kind === 'vimeo' ? (
            <iframe
              src={parsedVideo.src}
              title={item.title}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              className="h-full w-full border-0 pointer-events-none"
            />
          ) : item.thumbnailUrl ? (
            <img
              src={item.thumbnailUrl}
              alt={item.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-xs text-zinc-500">
              Vídeo
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
          <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-medium text-white">
              {item.title}
            </span>
          </div>
        </div>
      </article>
    );
  }

  return <VercelPreviewCard project={item} onExpand={onExpand} compact />;
};
