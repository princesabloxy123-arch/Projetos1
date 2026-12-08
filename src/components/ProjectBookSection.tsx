import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Layers,
  Maximize2,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { resolveProjectBookEntry } from '../data/projectBookData';
import type { ProjectItem } from '../types';
import { getDisplayHost, isSafeHttpOrRelativeUrl } from '../utils/video';

interface ProjectBookSectionProps {
  projects: ProjectItem[];
  onExpandProject: (project: ProjectItem) => void;
  onStartChatWithProject: (projectTitle: string) => void;
  onOpenFlash?: (project: ProjectItem) => void;
}

export const ProjectBookSection: React.FC<ProjectBookSectionProps> = ({
  projects,
  onExpandProject,
  onStartChatWithProject,
  onOpenFlash,
}) => {
  const visibleProjects = useMemo(
    () =>
      projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [projects]
  );

  const [viewMode, setViewMode] = useState<'book' | 'all'>('book');
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [visualKinds, setVisualKinds] = useState<Record<string, 'screen' | 'artwork'>>({});

  useEffect(() => {
    if (activeIndex >= visibleProjects.length && visibleProjects.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, visibleProjects.length]);

  if (visibleProjects.length === 0) {
    return null;
  }

  const displayedProjects =
    viewMode === 'book' ? [visibleProjects[activeIndex] ?? visibleProjects[0]] : visibleProjects;

  return (
    <section
      id="book-projetos"
      aria-label="Book e apresentação passo a passo dos projetos"
      className="space-y-6 rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-5 sm:p-7"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-4 border-b border-zinc-800/80 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-wide text-emerald-400">
            Book dos Projetos · Apresentação Passo a Passo
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
            Conheça cada projeto, seus diferenciais e oportunidades
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-300">
            Preparamos um book completo avaliando cada link publicado para mostrar o que há de
            melhor em funcionamento, como navegar passo a passo e quais oportunidades cada solução
            gera para o seu negócio.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('book')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'book'
                ? 'bg-zinc-800 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Página a Página</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('all')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'all'
                ? 'bg-zinc-800 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Ver Todos ({visibleProjects.length})</span>
          </button>
        </div>
      </div>

      {/* Chapter Selector Tabs in Book mode */}
      {viewMode === 'book' && visibleProjects.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleProjects.map((proj, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={`chap-${proj.id}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
                      : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  <span className="font-mono tabular-nums text-[11px]">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span>{proj.title}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) =>
                  prev === 0 ? visibleProjects.length - 1 : prev - 1
                )
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
              aria-label="Projeto anterior no book"
              title="Projeto anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-1.5 font-mono text-xs text-zinc-400 tabular-nums">
              {activeIndex + 1} / {visibleProjects.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) => (prev + 1) % visibleProjects.length)
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white"
              aria-label="Próximo projeto no book"
              title="Próximo projeto"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Book Spreads */}
      <div className="space-y-8">
        {displayedProjects.map((project, loopIdx) => {
          const book = resolveProjectBookEntry(project);
          const realIndex =
            viewMode === 'book' ? activeIndex : loopIdx;
          const safeUrl = isSafeHttpOrRelativeUrl(project.url)
            ? project.url
            : 'https://example.com';
          const host = getDisplayHost(safeUrl);
          const visualKind =
            book.artworkImage && visualKinds[project.id] === 'artwork' ? 'artwork' : 'screen';
          const activePhotoSrc =
            visualKind === 'artwork' && book.artworkImage
              ? book.artworkImage
              : project.thumbnailUrl || book.image;
          const imgError = Boolean(failedImages[`${project.id}-${visualKind}`]);

          return (
            <article
              key={`book-spread-${project.id}`}
              className={`grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch ${
                viewMode === 'all' && loopIdx > 0 ? 'border-t border-zinc-800/80 pt-8' : ''
              }`}
            >
              {/* Left Page: Book Image + Caption + Opportunities */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                  {book.artworkImage && (
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-950 px-3 py-2">
                      <span className="font-mono text-[10px] text-zinc-500">
                        CAPA DO PROJETO
                      </span>
                      <div className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setVisualKinds((prev) => ({ ...prev, [project.id]: 'screen' }))
                          }
                          className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            visualKind === 'screen'
                              ? 'bg-emerald-600 text-white'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          Tela Real
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setVisualKinds((prev) => ({ ...prev, [project.id]: 'artwork' }))
                          }
                          className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            visualKind === 'artwork'
                              ? 'bg-emerald-600 text-white'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          Arte do Book
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-950">
                    {!imgError ? (
                      <img
                        src={activePhotoSrc}
                        alt={`Capa e apresentação visual do projeto ${project.title}`}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [`${project.id}-${visualKind}`]: true,
                          }))
                        }
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 p-6 text-center">
                        <BookOpen className="mb-2 h-8 w-8 text-emerald-400" />
                        <p className="font-display text-lg font-semibold text-white">
                          {project.title}
                        </p>
                        <p className="mt-1 font-mono text-xs text-zinc-400">{host}</p>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-zinc-800/80 px-4 py-3">
                    <p className="text-xs leading-relaxed text-zinc-300">
                      {book.imageCaption}
                    </p>
                  </div>
                </div>

                {/* Opportunities of this project */}
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>Oportunidades deste projeto</span>
                  </div>
                  <ul className="space-y-2">
                    {book.opportunities.map((opp, oIdx) => (
                      <li
                        key={`opp-${project.id}-${oIdx}`}
                        className="flex items-start gap-2 text-xs leading-relaxed text-zinc-200"
                      >
                        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{opp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right Page: Evaluation, What's Good & Step-by-Step Guide */}
              <div className="flex flex-col justify-between gap-5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-5 sm:p-6 lg:col-span-7">
                <div className="space-y-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="font-mono tabular-nums text-emerald-400">
                        Capítulo {String(realIndex + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{project.category || 'Web App'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-zinc-500">{host}</span>
                    </div>

                    <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                      {project.title}
                    </h3>
                    <p className="text-sm font-medium text-emerald-300">{book.subtitle}</p>
                    <p className="text-sm leading-relaxed text-zinc-300">
                      {project.description ? `${project.description} ` : ''}
                      {book.summary}
                    </p>
                  </div>

                  {/* Evaluation: What's Best */}
                  <div className="space-y-2.5 border-t border-zinc-800/80 pt-4">
                    <h4 className="font-display text-sm font-semibold text-white">
                      O que há de melhor neste projeto
                    </h4>
                    <ul className="space-y-2">
                      {book.highlights.map((item, hIdx) => (
                        <li
                          key={`hl-${project.id}-${hIdx}`}
                          className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed text-zinc-300"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Step by Step for Visitors */}
                  <div className="space-y-2.5 border-t border-zinc-800/80 pt-4">
                    <h4 className="font-display text-sm font-semibold text-white">
                      Apresentação passo a passo para o visitante
                    </h4>
                    <ol className="space-y-2">
                      {book.steps.map((step, sIdx) => (
                        <li
                          key={`step-${project.id}-${sIdx}`}
                          className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed text-zinc-300"
                        >
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-zinc-700 bg-zinc-900 font-mono text-[11px] font-semibold text-emerald-300 tabular-nums">
                            {sIdx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                {/* Action Controls */}
                <div className="flex flex-wrap items-center gap-2.5 border-t border-zinc-800/80 pt-4">
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Visitar projeto</span>
                  </a>

                  {onOpenFlash && (
                    <button
                      type="button"
                      onClick={() => onOpenFlash(project)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-4 py-2 text-xs font-medium text-emerald-300 transition-colors hover:border-emerald-400 hover:text-white whitespace-nowrap shrink-0"
                    >
                      <Film className="h-3.5 w-3.5" />
                      <span>Flash Cinema</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onExpandProject(project)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Ver tela grande</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartChatWithProject(project.title)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Conversar sobre este projeto</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
