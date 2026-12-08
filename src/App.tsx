import { Lock, MessageCircle } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { AdminTab } from './components/AdminModal';
import { CenterPresentation } from './components/CenterPresentation';
import { MiniProjectMarquee } from './components/MiniProjectMarquee';
import { DEFAULT_PORTFOLIO_CONFIG } from './defaults';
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
        return { ...DEFAULT_PORTFOLIO_CONFIG, ...parsed };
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
  const [motionPaused, setMotionPaused] = useState(false);
  const [stripHovered, setStripHovered] = useState(false);
  const allMotionPaused = motionPaused || stripHovered;

  useEffect(() => {
    const seen = new Set<string>();
    const links: HTMLLinkElement[] = [];
    for (const project of config.projects) {
      if (!project.visible || !project.url) continue;
      try {
        const origin = new URL(project.url).origin;
        if (origin.startsWith('http') && !seen.has(origin) && seen.size < 12) {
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
    import('./firebase')
      .then(({ fetchPublicPortfolio }) => fetchPublicPortfolio())
      .then((data) => {
        if (active) {
          setConfig(data);
          writeCachedConfig(data);
        }
      })
      .catch(() => {
        // Keep cached/default content visible if network fails
      });
    return () => {
      active = false;
    };
  }, []);

  const openAdmin = (tab: AdminTab) => {
    setAdminTab(tab);
    setAdminOpen(true);
  };

  const whatsappHref = buildWhatsappHref(config.whatsappNumber, config.whatsappMessage);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 px-3 sm:px-6 pt-4 pb-6">
        <MiniProjectMarquee
          projects={config.projects}
          onExpandProject={setExpandedProject}
          paused={allMotionPaused}
          onHoverChange={setStripHovered}
          initialDelayMs={550}
        />

        <CenterPresentation
          config={config}
          viewerPaused={Boolean(expandedProject)}
          motionPaused={allMotionPaused}
          manualPaused={motionPaused}
          onHoverChange={setStripHovered}
          onToggleMotionPause={() => setMotionPaused((prev) => !prev)}
          onOpenAdminProjects={() => openAdmin('projects')}
          onExpandProject={setExpandedProject}
        />

        <MiniProjectMarquee
          projects={config.projects}
          onExpandProject={setExpandedProject}
          paused={allMotionPaused}
          onHoverChange={setStripHovered}
          initialDelayMs={950}
        />
      </main>

      <footer className="border-t border-zinc-800/80 bg-zinc-950/70">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-end gap-3 px-4 sm:px-6 py-3.5 text-xs text-zinc-500">
          <div className="flex items-center gap-3">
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
  );
}
