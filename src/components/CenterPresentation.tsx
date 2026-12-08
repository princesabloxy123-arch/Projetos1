import { Check, Copy, MessageCircle, Pause, Play, Plus } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PortfolioConfig, ProjectItem } from '../types';
import { buildWhatsappHref } from '../utils/video';
import { VercelPreviewCard } from './VercelPreviewCard';

interface CenterPresentationProps {
  config: PortfolioConfig;
  viewerPaused?: boolean;
  motionPaused?: boolean;
  manualPaused?: boolean;
  onHoverChange?: (hovered: boolean) => void;
  onToggleMotionPause?: () => void;
  onOpenAdminProjects: () => void;
  onExpandProject: (project: ProjectItem) => void;
}

const MAX_AUTO_LIVE_SLOTS = 4;

export const CenterPresentation: React.FC<CenterPresentationProps> = ({
  config,
  viewerPaused = false,
  motionPaused = false,
  manualPaused,
  onHoverChange,
  onToggleMotionPause,
  onOpenAdminProjects,
  onExpandProject,
}) => {
  const isManuallyPaused = manualPaused ?? motionPaused;
  const [copied, setCopied] = useState(false);
  const [loadSlot, setLoadSlot] = useState(0);
  const marqueeRef = useRef<HTMLDivElement>(null);
  const whatsappHref = buildWhatsappHref(config.whatsappNumber, config.whatsappMessage);

  const visibleProjects = useMemo(
    () =>
      config.projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [config.projects]
  );

  const marqueeItems = useMemo(() => {
    if (visibleProjects.length === 0) return [];
    if (visibleProjects.length === 1) {
      return [...visibleProjects, ...visibleProjects];
    }
    return visibleProjects;
  }, [visibleProjects]);

  const durationSeconds = Math.max(105, marqueeItems.length * 48);
  const keepAlive = marqueeItems.length <= 8;

  useEffect(() => {
    setLoadSlot(0);
  }, [marqueeItems.length]);

  useEffect(() => {
    if (motionPaused) return;
    const maxSlots = Math.min(MAX_AUTO_LIVE_SLOTS, marqueeItems.length * 2) - 1;
    if (loadSlot >= maxSlots) return;
    const timer = window.setTimeout(() => {
      setLoadSlot((prev) => Math.min(maxSlots, prev + 1));
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [loadSlot, marqueeItems.length, motionPaused]);

  const advanceLoadSlot = useCallback((slotIdx: number) => {
    setLoadSlot((prev) => (prev <= slotIdx ? Math.min(MAX_AUTO_LIVE_SLOTS - 1, slotIdx + 1) : prev));
  }, []);

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(config.whatsappDisplay || config.whatsappNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      id="apresentacao"
      className="flex flex-col gap-6 rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-5 sm:p-7"
    >
      {/* Top Heading: Apresentação, Meus Projetos & Raimundo Netto */}
      <div className="space-y-2 text-center">
        {config.topKicker && (
          <p className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-emerald-400">
            {config.topKicker}
          </p>
        )}
        <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white [text-wrap:balance]">
          {config.topTitle}
        </h1>
        {config.topDescription && (
          <p className="mx-auto max-w-prose text-xl sm:text-3xl font-semibold tracking-tight text-zinc-200">
            {config.topDescription}
          </p>
        )}
      </div>

      {/* Moving Projects Showcase in the Center */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-end gap-2 px-0.5">
          {onToggleMotionPause && marqueeItems.length > 0 && (
            <button
              type="button"
              onClick={onToggleMotionPause}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                isManuallyPaused
                  ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300 hover:text-emerald-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:text-white'
              }`}
              title={
                isManuallyPaused ? 'Retomar movimento da vitrine' : 'Pausar movimento para visualizar'
              }
            >
              {isManuallyPaused ? (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Retomar</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pausar</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAdminProjects}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white"
            title="Adicionar projeto ou link"
            aria-label="Adicionar projeto ou link"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {marqueeItems.length > 0 ? (
          <div
            ref={marqueeRef}
            onMouseEnter={() => onHoverChange?.(true)}
            onMouseLeave={() => onHoverChange?.(false)}
            className={`marquee-container relative overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-950/40 py-4 ${
              motionPaused ? 'is-paused' : ''
            }`}
          >
            <div
              className="animate-horizontal-marquee flex w-max"
              style={{
                ['--marquee-duration' as string]: `${durationSeconds}s`,
                animationDuration: `${durationSeconds}s`,
              }}
            >
              <div className="flex gap-6 pr-6">
                {marqueeItems.map((item, idx) => (
                  <div
                    key={`center-a-${item.id}-${idx}`}
                    className="w-[360px] sm:w-[540px] md:w-[700px] lg:w-[820px] shrink-0"
                  >
                    <VercelPreviewCard
                      project={item}
                      onExpand={onExpandProject}
                      lazyMount
                      keepAlive={keepAlive}
                      canAutoLoad={idx <= loadSlot && idx < MAX_AUTO_LIVE_SLOTS}
                      onLoadSettled={() => advanceLoadSlot(idx)}
                      viewerRootRef={marqueeRef}
                      viewerPaused={viewerPaused}
                    />
                  </div>
                ))}
              </div>
              <div className="flex gap-6 pr-6" aria-hidden="true">
                {marqueeItems.map((item, idx) => {
                  const slotIdx = idx + marqueeItems.length;
                  return (
                    <div
                      key={`center-b-${item.id}-${idx}`}
                      className="w-[360px] sm:w-[540px] md:w-[700px] lg:w-[820px] shrink-0"
                    >
                      <VercelPreviewCard
                        project={item}
                        onExpand={onExpandProject}
                        lazyMount
                        keepAlive={keepAlive}
                        canAutoLoad={slotIdx <= loadSlot && slotIdx < MAX_AUTO_LIVE_SLOTS}
                        onLoadSettled={() => advanceLoadSlot(slotIdx)}
                        viewerRootRef={marqueeRef}
                        viewerPaused={viewerPaused}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-7 text-center">
            <p className="text-sm text-zinc-400">Nenhum link postado ainda</p>
            <button
              type="button"
              onClick={onOpenAdminProjects}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white"
            >
              Postar link
            </button>
          </div>
        )}
      </div>

      {/* Bottom Description */}
      {(config.bottomTitle || config.bottomDescription) && (
        <div className="space-y-2 border-t border-zinc-800/80 pt-5 text-center">
          {config.bottomTitle && (
            <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-100 [text-wrap:balance]">
              {config.bottomTitle}
            </h2>
          )}
          {config.bottomDescription && (
            <p className="mx-auto max-w-prose text-sm leading-relaxed text-zinc-300 whitespace-pre-line">
              {config.bottomDescription}
            </p>
          )}
        </div>
      )}

      {/* WhatsApp Direct Contact Block */}
      <div
        id="contato"
        className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-4 sm:p-5"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <div>
            <p className="font-display text-sm font-semibold text-white">
              Gostou dos projetos apresentados?
            </p>
            <p className="mt-0.5 text-xs text-zinc-300">
              Chame diretamente no nosso WhatsApp{' '}
              <span className="font-mono font-medium text-emerald-300 tabular-nums">
                {config.whatsappDisplay}
              </span>
            </p>
          </div>

          <div className="flex w-full flex-col sm:flex-row items-center justify-center gap-2.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{config.whatsappCtaLabel || 'Falar no WhatsApp'}</span>
            </a>

            <button
              type="button"
              onClick={handleCopyNumber}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Número copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span className="tabular-nums">{config.whatsappDisplay}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
