import { Bot, Lock, Mail, MessageCircle } from 'lucide-react';
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import clearOceanBg from './assets/images/clear_ocean_bg_1798859114829.jpg';
import type { AdminTab } from './components/AdminModal';
import { CenterPresentation } from './components/CenterPresentation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GamesCommunityTickerBar } from './components/GamesCommunityTickerBar';
import { LanguageFlagSwitcher } from './components/LanguageFlagSwitcher';
import { LeftFloatingProjectMenu } from './components/LeftFloatingProjectMenu';
import { MiniProjectMarquee } from './components/MiniProjectMarquee';
import { MonetizeTickerBar } from './components/MonetizeTickerBar';
import { OfflineIndicator, PWAInstallBanner } from './components/PWAInstallBanner';
import { RightDarkHubMini } from './components/RightDarkHubMini';
import { TopDeploymentsBar } from './components/TopDeploymentsBar';
import { TopMiniProjectsStrip } from './components/TopMiniProjectsStrip';
import { UniverseProjectsStage } from './components/UniverseProjectsStage';
import { CONTACT_EMAIL } from './data/projectBookData';
import {
  DEFAULT_PORTFOLIO_CONFIG,
  enrichAndMergeShowcaseProjects,
} from './defaults';
import type { PortfolioConfig, ProjectItem } from './types';
import { trackAnalyticsEvent, trackPageViewOncePerSession } from './utils/analytics';
import { buildWhatsappHref } from './utils/video';

const AdminModal = lazy(() =>
  import('./components/AdminModal').then((m) => ({ default: m.AdminModal }))
);

const FacebookAgentModal = lazy(() =>
  import('./components/FacebookAgentModal').then((m) => ({
    default: m.FacebookAgentModal,
  }))
);

const ProjectLightboxModal = lazy(() =>
  import('./components/ProjectLightboxModal').then((m) => ({
    default: m.ProjectLightboxModal,
  }))
);

const FlashPresentationSection = lazy(() =>
  import('./components/FlashPresentationSection').then((m) => ({
    default: m.FlashPresentationSection,
  }))
);

const ProjectBookSection = lazy(() =>
  import('./components/ProjectBookSection').then((m) => ({
    default: m.ProjectBookSection,
  }))
);

const PollAndContactSection = lazy(() =>
  import('./components/PollAndContactSection').then((m) => ({
    default: m.PollAndContactSection,
  }))
);

const StoryAndReviewsFooter = lazy(() =>
  import('./components/StoryAndReviewsFooter').then((m) => ({
    default: m.StoryAndReviewsFooter,
  }))
);

const ClientChatWidget = lazy(() =>
  import('./components/ClientChatWidget').then((m) => ({
    default: m.ClientChatWidget,
  }))
);

const CACHE_KEY = 'vitrine_public_portfolio_v1';

interface DeferredSectionProps {
  forceMount?: boolean;
  placeholderClassName: string;
  children: React.ReactNode;
}

const DeferredSection: React.FC<DeferredSectionProps> = ({
  forceMount = false,
  placeholderClassName,
  children,
}) => {
  const [mounted, setMounted] = useState(forceMount);
  const holderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (forceMount) {
      setMounted(true);
    }
  }, [forceMount]);

  useEffect(() => {
    if (mounted) return;
    const el = holderRef.current;
    let timerId: number | undefined;
    let idleId: number | undefined;
    let io: IntersectionObserver | undefined;

    const reveal = () => setMounted(true);

    if (el && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            reveal();
            io?.disconnect();
          }
        },
        { rootMargin: '420px 0px' }
      );
      io.observe(el);
    }

    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(reveal, { timeout: 1100 });
    } else {
      timerId = window.setTimeout(reveal, 750);
    }

    return () => {
      io?.disconnect();
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, [mounted]);

  if (!mounted) {
    return <div ref={holderRef} className={placeholderClassName} aria-hidden="true" />;
  }

  return (
    <div className="below-fold-section">
      <Suspense fallback={<div className={placeholderClassName} />}>{children}</Suspense>
    </div>
  );
};

function readCachedConfig(): PortfolioConfig {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PortfolioConfig;
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.projects)) {
        const safeVideoUrl =
          typeof parsed.videoUrl === 'string' &&
          parsed.videoUrl.trim() &&
          !/^\/uploads\/apresentacao-179691/.test(parsed.videoUrl)
            ? parsed.videoUrl
            : DEFAULT_PORTFOLIO_CONFIG.videoUrl;
        const safeWhatsappNumber =
          typeof parsed.whatsappNumber === 'string' &&
          !parsed.whatsappNumber.includes('981154517')
            ? parsed.whatsappNumber
            : DEFAULT_PORTFOLIO_CONFIG.whatsappNumber;
        const safeWhatsappDisplay =
          typeof parsed.whatsappDisplay === 'string' &&
          !parsed.whatsappDisplay.includes('98115-4517')
            ? parsed.whatsappDisplay
            : DEFAULT_PORTFOLIO_CONFIG.whatsappDisplay;
        return {
          ...DEFAULT_PORTFOLIO_CONFIG,
          ...parsed,
          videoUrl: safeVideoUrl,
          whatsappNumber: safeWhatsappNumber,
          whatsappDisplay: safeWhatsappDisplay,
          projects: enrichAndMergeShowcaseProjects(parsed.projects),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PORTFOLIO_CONFIG;
}

function writeCachedConfig(nextConfig: PortfolioConfig): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(nextConfig));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [config, setConfig] = useState<PortfolioConfig>(() => readCachedConfig());
  const [expandedProject, setExpandedProject] = useState<ProjectItem | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>('projects');
  const [fbAgentOpen, setFbAgentOpen] = useState(false);
  const [chatProject, setChatProject] = useState<string | null>(null);
  const [chatOpenSignal, setChatOpenSignal] = useState(0);
  const [flashProjectId, setFlashProjectId] = useState<string | null>(null);
  const [flashOpenSignal, setFlashOpenSignal] = useState(0);
  const [chatMounted, setChatMounted] = useState(false);

  useEffect(() => {
    if (chatOpenSignal > 0) {
      setChatMounted(true);
    }
  }, [chatOpenSignal]);

  useEffect(() => {
    if (chatMounted) return;
    let timerId: number | undefined;
    let idleId: number | undefined;
    const mountChat = () => setChatMounted(true);

    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(mountChat, { timeout: 1000 });
    } else {
      timerId = window.setTimeout(mountChat, 700);
    }

    return () => {
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, [chatMounted]);

  useEffect(() => {
    let active = true;
    let analyticsIdleId: number | undefined;
    let analyticsTimerId: number | undefined;

    const loadServerOverlay = async () => {
      try {
        const res = await fetch('/api/portfolio', { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          return (await res.json()) as Partial<PortfolioConfig>;
        }
      } catch {
        // Static hosting without Express backend
      }
      return null;
    };

    const startSync = () => {
      Promise.allSettled([
        import('./firebase').then(({ fetchPublicPortfolio }) => fetchPublicPortfolio()),
        loadServerOverlay(),
      ]).then(([remoteRes, serverRes]) => {
        if (!active) return;
        const data =
          remoteRes.status === 'fulfilled' ? remoteRes.value : DEFAULT_PORTFOLIO_CONFIG;
        const serverData = serverRes.status === 'fulfilled' ? serverRes.value : null;
        const merged: PortfolioConfig = {
          ...data,
          videoUrl:
            serverData?.videoUrl ||
            data.videoUrl ||
            DEFAULT_PORTFOLIO_CONFIG.videoUrl,
          videoTitle: serverData?.videoTitle || data.videoTitle,
          whatsappNumber:
            serverData?.whatsappNumber ||
            data.whatsappNumber ||
            DEFAULT_PORTFOLIO_CONFIG.whatsappNumber,
          whatsappDisplay:
            serverData?.whatsappDisplay ||
            data.whatsappDisplay ||
            DEFAULT_PORTFOLIO_CONFIG.whatsappDisplay,
          projects:
            Array.isArray(serverData?.projects) && serverData.projects.length > 0
              ? enrichAndMergeShowcaseProjects(serverData.projects)
              : data.projects,
        };
        setConfig(merged);
        writeCachedConfig(merged);
      });
    };

    let syncIdleId: number | undefined;
    let syncTimer: number | undefined;
    if (typeof window.requestIdleCallback === 'function') {
      syncIdleId = window.requestIdleCallback(startSync, { timeout: 600 });
    } else {
      syncTimer = window.setTimeout(startSync, 250);
    }

    const runAnalytics = () => {
      if (active) {
        trackPageViewOncePerSession();
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      analyticsIdleId = window.requestIdleCallback(runAnalytics, { timeout: 1500 });
    } else {
      analyticsTimerId = window.setTimeout(runAnalytics, 900);
    }

    return () => {
      active = false;
      if (syncIdleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(syncIdleId);
      }
      if (syncTimer !== undefined) {
        window.clearTimeout(syncTimer);
      }
      if (analyticsIdleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(analyticsIdleId);
      }
      if (analyticsTimerId !== undefined) {
        window.clearTimeout(analyticsTimerId);
      }
    };
  }, []);

  const openAdmin = (tab: AdminTab) => {
    setAdminTab(tab);
    setAdminOpen(true);
  };

  const handleExpandProject = (project: ProjectItem) => {
    setExpandedProject(project);
    void trackAnalyticsEvent('project_open', project.title || 'Projeto');
  };

  const handleStartChatWithProject = (projectTitle: string) => {
    setChatProject(projectTitle);
    setChatOpenSignal((prev) => prev + 1);
    void trackAnalyticsEvent('chat_open', projectTitle || 'Chat Rápido');
  };

  const handleOpenFlash = (project: ProjectItem) => {
    setFlashProjectId(project.id);
    setFlashOpenSignal((prev) => prev + 1);
    void trackAnalyticsEvent('flash_cinema', project.title || 'Flash Cinema');
  };

  const visibleProjects = useMemo(
    () =>
      config.projects
        .filter((p) => p.visible)
        .sort((a, b) => a.order - b.order),
    [config.projects]
  );

  const whatsappHref = buildWhatsappHref(config.whatsappNumber, config.whatsappMessage);

  return (
    <ErrorBoundary>
      <div className="relative isolate flex min-h-screen flex-col text-zinc-900">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 bg-sky-100"
        >
          <img
            src={clearOceanBg}
            alt=""
            referrerPolicy="no-referrer"
            decoding="async"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-sky-50/15 to-cyan-50/30" />
        </div>
        <div className="relative w-full overflow-hidden border-b border-amber-500/40 bg-black py-2.5 sm:py-3 px-4 text-center">
          <div className="relative mx-auto max-w-[1600px]">
            <div className="flex items-center justify-center gap-3 sm:gap-5">
              <span
                aria-hidden="true"
                className="hidden sm:block h-px w-12 md:w-20 bg-gradient-to-r from-transparent via-amber-400/70 to-amber-300"
              />
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rotate-45 bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.95)] shrink-0"
              />
              <img
                src="/brand-icon-96.png"
                alt="Projetos Raimundo Netto"
                width={40}
                height={40}
                decoding="async"
                className="h-8 w-8 sm:h-10 sm:w-10 shrink-0 rounded-full object-cover shadow-[0_0_14px_rgba(251,191,36,0.45)]"
              />
              <p className="notranslate gold-shimmer-text font-display text-base sm:text-xl md:text-2xl font-extrabold uppercase tracking-[0.14em] leading-none drop-shadow-[0_0_14px_rgba(251,191,36,0.32)]">
                Plataforma Projetos RN
              </p>
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rotate-45 bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.95)] shrink-0"
              />
              <span
                aria-hidden="true"
                className="hidden sm:block h-px w-12 md:w-20 bg-gradient-to-l from-transparent via-amber-400/70 to-amber-300"
              />
            </div>

            <p className="mx-auto mt-1.5 max-w-3xl text-[10px] sm:text-[11px] leading-snug text-amber-100/85">
              Valor da venda do projeto com todo o diretório em PWA ou em JSON:{' '}
              <strong className="font-semibold text-amber-300">de R$ 5 mil até R$ 10 mil</strong>
              {' · '}
              Construção de projeto entregando já com DNS:{' '}
              <strong className="font-semibold text-amber-300">de R$ 800 até R$ 2 mil</strong>
              {' · '}
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void trackAnalyticsEvent('whatsapp_click', 'Banner Topo Preços')}
                className="font-semibold text-amber-300 underline decoration-amber-400/60 underline-offset-2 transition-colors hover:text-amber-200"
              >
                Entre em contato
              </a>{' '}
              para a construção do seu projeto.
            </p>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden"
          >
            <div className="gold-beam-line h-full w-1/2" />
          </div>
        </div>
        <TopDeploymentsBar
          projects={config.projects}
          viewerPaused={Boolean(expandedProject || adminOpen || fbAgentOpen)}
          onExpandProject={handleExpandProject}
          onOpenAdminGames={() => openAdmin('games')}
        />
        <div className="mx-auto w-full max-w-[1600px] px-3 sm:px-6 pt-3">
          <UniverseProjectsStage
            projects={visibleProjects}
            viewerPaused={Boolean(expandedProject || adminOpen || fbAgentOpen)}
            compact
            onExpandProject={handleExpandProject}
            onOpenFlash={handleOpenFlash}
            onOpenAdminProjects={() => openAdmin('projects')}
          />
        </div>
        <PWAInstallBanner />

        <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6 px-3 sm:px-6 pt-4 pb-10">
          <MiniProjectMarquee
            projects={config.projects}
            position="top"
            viewerPaused={Boolean(expandedProject)}
            onExpandProject={handleExpandProject}
            onOpenFlash={handleOpenFlash}
          />

          <div className="flex flex-col gap-2.5">
            <MonetizeTickerBar />
            <GamesCommunityTickerBar />
          </div>

          <CenterPresentation
            config={config}
            viewerPaused={Boolean(expandedProject)}
            onOpenAdminProjects={() => openAdmin('projects')}
            onOpenAdminGames={() => openAdmin('games')}
            onOpenAdminVideo={() => openAdmin('video')}
            onExpandProject={handleExpandProject}
            onOpenFlash={handleOpenFlash}
          />

          <MiniProjectMarquee
            projects={config.projects}
            position="bottom"
            viewerPaused={Boolean(expandedProject)}
            onExpandProject={handleExpandProject}
            onOpenFlash={handleOpenFlash}
          />

          <TopMiniProjectsStrip
            projects={config.projects}
            viewerPaused={Boolean(expandedProject || adminOpen || fbAgentOpen)}
            onExpandProject={handleExpandProject}
            ariaLabel="Miniaturas dos projetos antes da apresentação cinematográfica"
            className="flex w-full items-center gap-1.5 bg-transparent py-0.5"
          />

          <DeferredSection
            forceMount={flashOpenSignal > 0}
            placeholderClassName="min-h-[460px] rounded-2xl border border-cyan-200/70 bg-white/60"
          >
            <FlashPresentationSection
              projects={config.projects}
              selectedProjectId={flashProjectId}
              openSignal={flashOpenSignal}
              viewerPaused={Boolean(expandedProject)}
              onExpandProject={handleExpandProject}
              onStartChatWithProject={handleStartChatWithProject}
            />
          </DeferredSection>

          <DeferredSection placeholderClassName="min-h-[420px] rounded-2xl border border-cyan-200/70 bg-white/60">
            <ProjectBookSection
              projects={config.projects}
              onExpandProject={handleExpandProject}
              onStartChatWithProject={handleStartChatWithProject}
              onOpenFlash={handleOpenFlash}
            />
          </DeferredSection>

          <DeferredSection placeholderClassName="min-h-[360px] rounded-2xl border border-cyan-200/70 bg-white/60">
            <PollAndContactSection projects={config.projects} />
          </DeferredSection>

          <DeferredSection placeholderClassName="min-h-[340px] rounded-2xl border border-cyan-200/70 bg-white/60">
            <StoryAndReviewsFooter projects={config.projects} />
          </DeferredSection>
        </main>

        <TopMiniProjectsStrip
          projects={config.projects}
          viewerPaused={Boolean(expandedProject || adminOpen || fbAgentOpen)}
          onExpandProject={handleExpandProject}
          ariaLabel="Miniaturas dos projetos no rodapé"
          className="mx-auto flex w-full max-w-[1600px] items-center gap-1.5 bg-transparent px-3 sm:px-6 pt-1 pb-3"
        />

        <footer className="border-t border-cyan-200/80 bg-white/80">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 text-xs text-zinc-600">
            <span>
              Projetos Raimundo Netto · Macapá (AP) para todo o Brasil
            </span>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center gap-1.5 font-mono text-zinc-700 hover:text-zinc-950 transition-colors"
              >
                <Mail className="h-3.5 w-3.5 text-emerald-600" />
                <span>{CONTACT_EMAIL}</span>
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void trackAnalyticsEvent('whatsapp_click', 'WhatsApp Rodapé')}
                className="inline-flex items-center gap-1.5 font-medium text-emerald-700 hover:text-emerald-600 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span className="tabular-nums">{config.whatsappDisplay}</span>
              </a>
              <button
                type="button"
                onClick={() => setFbAgentOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 transition-colors hover:border-sky-600 hover:bg-sky-600 hover:text-white whitespace-nowrap shrink-0"
              >
                <Bot className="h-3 w-3" />
                <span>Agente Facebook</span>
              </button>
              <button
                type="button"
                onClick={() => openAdmin('projects')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <Lock className="h-3 w-3" />
                <span>Painel Admin</span>
              </button>
            </div>
          </div>
        </footer>

        <div className="pointer-events-none fixed left-1.5 sm:left-3 top-[172px] sm:top-[160px] bottom-3 z-40 flex flex-col items-start gap-2">
          <LeftFloatingProjectMenu
            projects={config.projects}
            viewerPaused={Boolean(expandedProject || adminOpen || fbAgentOpen)}
            onExpandProject={handleExpandProject}
          />
        </div>

        <RightDarkHubMini
          projects={visibleProjects}
          viewerPaused={Boolean(expandedProject || adminOpen || fbAgentOpen)}
          onExpandProject={handleExpandProject}
        />

        <LanguageFlagSwitcher />

        {chatMounted && (
          <Suspense fallback={null}>
            <ClientChatWidget
              projects={config.projects}
              preselectedProject={chatProject}
              openSignal={chatOpenSignal}
              viewerPaused={Boolean(expandedProject || adminOpen || fbAgentOpen)}
              onExpandProject={handleExpandProject}
            />
          </Suspense>
        )}

        {expandedProject && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-zinc-900/45 backdrop-blur-sm" />}>
            <ProjectLightboxModal
              project={expandedProject}
              onClose={() => setExpandedProject(null)}
            />
          </Suspense>
        )}

        {adminOpen && (
          <Suspense fallback={null}>
            <AdminModal
              isOpen={adminOpen}
              initialTab={adminTab}
              config={config}
              onConfigSaved={(nextConfig) => {
                setConfig(nextConfig);
                writeCachedConfig(nextConfig);
              }}
              onClose={() => setAdminOpen(false)}
            />
          </Suspense>
        )}

        {fbAgentOpen && (
          <Suspense fallback={null}>
            <FacebookAgentModal
              isOpen={fbAgentOpen}
              portfolioConfig={config}
              onClose={() => setFbAgentOpen(false)}
            />
          </Suspense>
        )}

        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
