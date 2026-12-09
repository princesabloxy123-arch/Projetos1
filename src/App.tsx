import { Lock, Mail, MessageCircle } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { AdminTab } from './components/AdminModal';
import { CenterPresentation } from './components/CenterPresentation';
import { ClientChatWidget } from './components/ClientChatWidget';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlashPresentationSection } from './components/FlashPresentationSection';
import { MiniProjectMarquee } from './components/MiniProjectMarquee';
import { PollAndContactSection } from './components/PollAndContactSection';
import { ProjectBookSection } from './components/ProjectBookSection';
import { RightFloatingVideoWidget } from './components/RightFloatingVideoWidget';
import { StoryAndReviewsFooter } from './components/StoryAndReviewsFooter';
import { TopDeploymentsBar } from './components/TopDeploymentsBar';
import { CONTACT_EMAIL } from './data/projectBookData';
import {
  DEFAULT_PORTFOLIO_CONFIG,
  enrichAndMergeShowcaseProjects,
} from './defaults';
import type { PortfolioConfig, ProjectItem } from './types';
import { buildWhatsappHref } from './utils/video';

const AdminModal = lazy(() =>
  import('./components/AdminModal').then((m) => ({ default: m.AdminModal }))
);

const ProjectLightboxModal = lazy(() =>
  import('./components/ProjectLightboxModal').then((m) => ({
    default: m.ProjectLightboxModal,
  }))
);

const CACHE_KEY = 'vitrine_public_portfolio_v1';

function readCachedConfig(): PortfolioConfig {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PortfolioConfig;
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.projects)) {
        return {
          ...DEFAULT_PORTFOLIO_CONFIG,
          ...parsed,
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
  const [chatProject, setChatProject] = useState<string | null>(null);
  const [chatOpenSignal, setChatOpenSignal] = useState(0);
  const [flashProjectId, setFlashProjectId] = useState<string | null>(null);
  const [flashOpenSignal, setFlashOpenSignal] = useState(0);

  useEffect(() => {
    const seen = new Set<string>();
    const links: HTMLLinkElement[] = [];
    for (const project of config.projects) {
      if (!project.visible || !project.url) continue;
      try {
        const origin = new URL(project.url).origin;
        if (origin.startsWith('http') && !seen.has(origin) && seen.size < 24) {
          seen.add(origin);
          if (!document.head.querySelector(`link[rel="preconnect"][href="${origin}"]`)) {
            const dns = document.createElement('link');
            dns.rel = 'dns-prefetch';
            dns.href = origin;
            const pre = document.createElement('link');
            pre.rel = 'preconnect';
            pre.href = origin;
            pre.crossOrigin = 'anonymous';
            document.head.append(dns, pre);
            links.push(dns, pre);
          }
        }
      } catch {
        // ignore invalid urls
      }
    }
    return () => {
      for (const link of links) {
        link.remove();
      }
    };
  }, [config.projects]);

  useEffect(() => {
    let active = true;
    const loadServerOverlay = async () => {
      try {
        const res = await fetch('/api/portfolio');
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          return (await res.json()) as Partial<PortfolioConfig>;
        }
      } catch {
        // Static hosting without Express backend
      }
      return null;
    };

    Promise.all([
      import('./firebase').then(({ fetchPublicPortfolio }) => fetchPublicPortfolio()),
      loadServerOverlay(),
    ])
      .then(([data, serverData]) => {
        if (!active) return;
        const merged: PortfolioConfig = {
          ...data,
          videoUrl: data.videoUrl || serverData?.videoUrl || '',
          videoTitle: data.videoTitle || serverData?.videoTitle || data.videoTitle,
        };
        setConfig(merged);
        writeCachedConfig(merged);
      })
      .catch(() => {
        // Keep cached/default content visible if network fails
      });
    const preloadTimer = window.setTimeout(() => {
      void import('./components/ProjectLightboxModal');
    }, 120);

    return () => {
      active = false;
      window.clearTimeout(preloadTimer);
    };
  }, []);

  const openAdmin = (tab: AdminTab) => {
    setAdminTab(tab);
    setAdminOpen(true);
  };

  const handleStartChatWithProject = (projectTitle: string) => {
    setChatProject(projectTitle);
    setChatOpenSignal((prev) => prev + 1);
  };

  const handleOpenFlash = (project: ProjectItem) => {
    setFlashProjectId(project.id);
    setFlashOpenSignal((prev) => prev + 1);
  };

  const handleExpandFloatingVideo = () => {
    if (!config.videoUrl) {
      openAdmin('video');
      return;
    }
    setExpandedProject({
      id: 'floating-presentation-video',
      title: config.videoTitle || 'Vídeo de Apresentação',
      url: config.videoUrl,
      side: 'both',
      category: 'Vídeo',
      description: config.topDescription || 'Apresentação dos Projetos',
      thumbnailUrl: config.videoPoster,
      previewMode: 'live',
      visible: true,
      order: 0,
    });
  };

  const whatsappHref = buildWhatsappHref(config.whatsappNumber, config.whatsappMessage);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
        <TopDeploymentsBar />

        <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6 px-3 sm:px-6 pt-4 pb-10">
          <MiniProjectMarquee
            projects={config.projects}
            position="top"
            viewerPaused={Boolean(expandedProject)}
            onExpandProject={setExpandedProject}
            onOpenFlash={handleOpenFlash}
          />

          <CenterPresentation
            config={config}
            viewerPaused={Boolean(expandedProject)}
            onOpenAdminProjects={() => openAdmin('projects')}
            onExpandProject={setExpandedProject}
            onOpenFlash={handleOpenFlash}
          />

          <MiniProjectMarquee
            projects={config.projects}
            position="bottom"
            viewerPaused={Boolean(expandedProject)}
            onExpandProject={setExpandedProject}
            onOpenFlash={handleOpenFlash}
          />

          <FlashPresentationSection
            projects={config.projects}
            selectedProjectId={flashProjectId}
            openSignal={flashOpenSignal}
            viewerPaused={Boolean(expandedProject)}
            onExpandProject={setExpandedProject}
            onStartChatWithProject={handleStartChatWithProject}
          />

          <ProjectBookSection
            projects={config.projects}
            onExpandProject={setExpandedProject}
            onStartChatWithProject={handleStartChatWithProject}
            onOpenFlash={handleOpenFlash}
          />

          <PollAndContactSection projects={config.projects} />

          <StoryAndReviewsFooter projects={config.projects} />
        </main>

        <footer className="border-t border-zinc-800/80 bg-zinc-950/70">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 text-xs text-zinc-400">
            <span>
              Projetos Raimundo Netto · Macapá (AP) para todo o Brasil
            </span>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center gap-1.5 font-mono text-zinc-300 hover:text-white transition-colors"
              >
                <Mail className="h-3.5 w-3.5 text-emerald-400" />
                <span>{CONTACT_EMAIL}</span>
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span className="tabular-nums">{config.whatsappDisplay}</span>
              </a>
              <button
                type="button"
                onClick={() => openAdmin('projects')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white whitespace-nowrap shrink-0"
              >
                <Lock className="h-3 w-3" />
                <span>Painel Admin</span>
              </button>
            </div>
          </div>
        </footer>

        <RightFloatingVideoWidget
          config={config}
          hidden={Boolean(expandedProject) || adminOpen}
          onInsertVideo={() => openAdmin('video')}
          onExpandVideo={handleExpandFloatingVideo}
        />

        <ClientChatWidget
          projects={config.projects}
          preselectedProject={chatProject}
          openSignal={chatOpenSignal}
        />

        {expandedProject && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" />}>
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
      </div>
    </ErrorBoundary>
  );
}
