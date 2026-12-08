import { Lock, MessageCircle } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { AdminTab } from './components/AdminModal';
import { CenterPresentation } from './components/CenterPresentation';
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
      <main className="mx-auto w-full max-w-4xl flex-1 px-3 sm:px-5 pt-4 sm:pt-6 pb-6">
        <CenterPresentation
          config={config}
          onOpenAdminVideo={() => openAdmin('video')}
          onOpenAdminProjects={() => openAdmin('projects')}
          onExpandProject={setExpandedProject}
        />
      </main>

      <footer className="border-t border-zinc-800/80 bg-zinc-950/70">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-end gap-3 px-4 sm:px-6 py-3.5 text-xs text-zinc-500">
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
        <Suspense fallback={null}>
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
