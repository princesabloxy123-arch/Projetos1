import React, { useMemo } from 'react';
import type { PortfolioConfig, ProjectItem } from '../types';
import { parseVideoSource } from '../utils/video';
import { SideMiniCard } from './ProjectColumn';

interface BottomShowcaseRailProps {
  config: PortfolioConfig;
  onExpandProject: (project: ProjectItem) => void;
}

export const BottomShowcaseRail: React.FC<BottomShowcaseRailProps> = ({
  config,
  onExpandProject,
}) => {
  const allVisibleProjects = useMemo(
    () =>
      config.projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [config.projects]
  );

  const railItems = useMemo(() => {
    const items: ProjectItem[] = [...allVisibleProjects];
    if (config.mirrorVideoOnSides) {
      const parsed = parseVideoSource(config.videoUrl);
      const hasVideo = parsed.kind !== 'none';
      items.unshift({
        id: '__mirror-video-bottom',
        title: config.videoTitle || 'Apresentação',
        url: hasVideo ? config.videoUrl : '#apresentacao',
        side: 'both',
        category: 'Vídeo',
        description: '',
        thumbnailUrl: config.videoPoster,
        previewMode: hasVideo ? 'live' : 'poster',
        visible: true,
        order: 0,
      });
    }
    return items;
  }, [
    allVisibleProjects,
    config.mirrorVideoOnSides,
    config.videoUrl,
    config.videoTitle,
    config.videoPoster,
  ]);

  const marqueeItems = useMemo(() => {
    if (railItems.length === 0) return [];
    if (railItems.length === 1) {
      return [...railItems, ...railItems, ...railItems, ...railItems];
    }
    if (railItems.length === 2) {
      return [...railItems, ...railItems, ...railItems];
    }
    if (railItems.length === 3) {
      return [...railItems, ...railItems];
    }
    return railItems;
  }, [railItems]);

  if (marqueeItems.length === 0) {
    return null;
  }

  const durationSeconds = Math.max(20, marqueeItems.length * 6);

  return (
    <section aria-label="Projetos e vídeos na base" className="mt-4 sm:mt-6">
      <div className="marquee-container relative overflow-hidden rounded-xl border border-zinc-800/70 bg-zinc-950/60 py-2.5">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[#09090B] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[#09090B] to-transparent" />

        <div
          className="animate-horizontal-marquee flex w-max"
          style={{ ['--marquee-duration' as string]: `${durationSeconds}s` }}
        >
          <div className="flex gap-3 pr-3">
            {marqueeItems.map((item, idx) => (
              <div key={`bot-a-${item.id}-${idx}`} className="w-[210px] sm:w-[240px] shrink-0">
                <SideMiniCard item={item} onExpand={onExpandProject} />
              </div>
            ))}
          </div>
          <div className="flex gap-3 pr-3" aria-hidden="true">
            {marqueeItems.map((item, idx) => (
              <div key={`bot-b-${item.id}-${idx}`} className="w-[210px] sm:w-[240px] shrink-0">
                <SideMiniCard item={item} onExpand={onExpandProject} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
