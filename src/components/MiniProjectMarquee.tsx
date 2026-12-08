import { ExternalLink, Globe, Play } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { ProjectItem } from '../types';
import {
  getDisplayHost,
  getYoutubeVideoId,
  isSafeHttpOrRelativeUrl,
  parseVideoSource,
} from '../utils/video';

interface MiniProjectMarqueeProps {
  projects: ProjectItem[];
  onExpandProject: (project: ProjectItem) => void;
  reverse?: boolean;
  paused?: boolean;
  onHoverChange?: (hovered: boolean) => void;
}

const MiniCard: React.FC<{
  project: ProjectItem;
  onExpand: (project: ProjectItem) => void;
}> = ({ project, onExpand }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const safeUrl = isSafeHttpOrRelativeUrl(project.url) ? project.url : 'https://example.com';
  const displayHost = getDisplayHost(safeUrl);
  const parsedVideo = parseVideoSource(safeUrl);
  const youtubeId = getYoutubeVideoId(safeUrl);
  const coverImage =
    project.thumbnailUrl ||
    (youtubeId ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg` : '');
  const isVideo =
    parsedVideo.kind === 'youtube' ||
    parsedVideo.kind === 'vimeo' ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(safeUrl);

  return (
    <div className="group flex w-[185px] sm:w-[210px] shrink-0 flex-col overflow-hidden rounded-lg border border-zinc-800/90 bg-zinc-900/80 transition-colors hover:border-zinc-600">
      <button
        type="button"
        onClick={() => onExpand(project)}
        className="relative h-[86px] w-full overflow-hidden bg-zinc-950 text-left"
        title={`Visualizar ${project.title}`}
      >
        {coverImage && !imgFailed ? (
          <>
            <img
              src={coverImage}
              alt={project.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
            {isVideo && (
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-zinc-950/75 text-white">
                  <Play className="ml-0.5 h-3 w-3 fill-current" />
                </span>
              </span>
            )}
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-950 px-2.5 text-center">
            {isVideo ? (
              <Play className="mb-1 h-4 w-4 text-emerald-400" />
            ) : (
              <Globe className="mb-1 h-4 w-4 text-emerald-400/80" />
            )}
            <span className="w-full truncate font-mono text-[10px] text-zinc-400">
              {displayHost}
            </span>
          </div>
        )}
      </button>

      <div className="flex items-center justify-between gap-1.5 border-t border-zinc-800/80 px-2.5 py-1.5">
        <button
          type="button"
          onClick={() => onExpand(project)}
          className="min-w-0 flex-1 text-left"
        >
          <p className="truncate font-display text-[11px] font-semibold text-zinc-100 group-hover:text-emerald-300 transition-colors">
            {project.title}
          </p>
        </button>

        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Abrir ${project.title}`}
          aria-label={`Abrir ${project.title} em nova aba`}
          className="shrink-0 text-zinc-500 transition-colors hover:text-emerald-400"
        >
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
};

export const MiniProjectMarquee: React.FC<MiniProjectMarqueeProps> = ({
  projects,
  onExpandProject,
  reverse = false,
  paused = false,
  onHoverChange,
}) => {
  const visibleProjects = useMemo(
    () =>
      projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [projects]
  );

  const trackItems = useMemo(() => {
    if (visibleProjects.length === 0) return [];
    const minItems = 6;
    const repeated: ProjectItem[] = [];
    while (repeated.length < minItems) {
      repeated.push(...visibleProjects);
    }
    return repeated;
  }, [visibleProjects]);

  if (trackItems.length === 0) return null;

  const durationSeconds = Math.max(105, trackItems.length * 14);

  return (
    <div
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      className={`marquee-container relative overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-900/40 py-2.5 ${
        paused ? 'is-paused' : ''
      }`}
    >
      <div
        className="animate-horizontal-marquee flex w-max"
        style={{
          ['--marquee-duration' as string]: `${durationSeconds}s`,
          animationDuration: `${durationSeconds}s`,
          animationDirection: reverse ? 'reverse' : 'normal',
        }}
      >
        <div className="flex gap-3 pr-3">
          {trackItems.map((item, idx) => (
            <MiniCard
              key={`mini-a-${item.id}-${idx}`}
              project={item}
              onExpand={onExpandProject}
            />
          ))}
        </div>
        <div className="flex gap-3 pr-3" aria-hidden="true">
          {trackItems.map((item, idx) => (
            <MiniCard
              key={`mini-b-${item.id}-${idx}`}
              project={item}
              onExpand={onExpandProject}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
