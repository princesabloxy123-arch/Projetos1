import { Lock, MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminModal, type AdminTab } from './components/AdminModal';
import { BottomShowcaseRail } from './components/BottomShowcaseRail';
import { CenterPresentation } from './components/CenterPresentation';
import { ProjectColumn } from './components/ProjectColumn';
import { ProjectLightboxModal } from './components/ProjectLightboxModal';
import { fetchPublicPortfolio } from './firebase';
import type { PortfolioConfig, ProjectItem } from './types';
import { buildWhatsappHref } from './utils/video';

export default function App() {
  const [config, setConfig] = useState<PortfolioConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [expandedProject, setExpandedProject] = useState<ProjectItem | null>(null);

  const [adminOpen, setAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>('projects');

  useEffect(() => {
    let active = true;
    fetchPublicPortfolio()
      .then((data) => {
        if (active) {
          setConfig(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError('Não foi possível carregar os projetos no momento.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const openAdmin = (tab: AdminTab) => {
    setAdminTab(tab);
    setAdminOpen(true);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-zinc-400">
        <p className="text-sm font-medium">Carregando...</p>
      </div>
    );
  }

  if (error || !config) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#09090B] px-6 text-center">
        <p className="text-sm font-medium text-rose-400">{error || 'Erro ao carregar.'}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const whatsappHref = buildWhatsappHref(config.whatsappNumber, config.whatsappMessage);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      {/* Main Showcase starting immediately at the top — no bulky top bar */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 sm:px-5 pt-3 sm:pt-4 pb-6">
        {/* Mobile (<640px): Moving rails side-by-side RIGHT AT THE TOP above the center video */}
        <div className="grid grid-cols-2 sm:grid-cols-[155px_1fr_155px] md:grid-cols-[195px_1fr_195px] lg:grid-cols-[230px_1fr_230px] xl:grid-cols-[250px_1fr_250px] gap-3 sm:gap-4 lg:gap-6 items-start">
          {/* Left Small Moving Rail — top-left on all screen sizes */}
          <div className="order-1">
            <ProjectColumn
              id="projetos-esquerda"
              side="left"
              config={config}
              onExpandProject={setExpandedProject}
              onOpenAdminProjects={() => openAdmin('projects')}
            />
          </div>

          {/* Right Small Moving Rail — top-right on all screen sizes */}
          <div className="order-2 sm:order-3">
            <ProjectColumn
              id="projetos-direita"
              side="right"
              config={config}
              onExpandProject={setExpandedProject}
              onOpenAdminProjects={() => openAdmin('projects')}
            />
          </div>

          {/* Central Video Presentation + Top/Bottom Descriptions + WhatsApp */}
          <div className="col-span-2 sm:col-span-1 order-3 sm:order-2">
            <CenterPresentation
              config={config}
              onOpenAdminVideo={() => openAdmin('video')}
            />
          </div>
        </div>

        {/* Moving Showcase Copy at the Bottom Base */}
        <BottomShowcaseRail
          config={config}
          onExpandProject={setExpandedProject}
        />
      </main>

      {/* Quiet Bottom Action Bar with Admin & WhatsApp */}
      <footer className="border-t border-zinc-800/80 bg-zinc-950/70">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-end gap-3 px-4 sm:px-6 py-3.5 text-xs text-zinc-500">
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

      <ProjectLightboxModal
        project={expandedProject}
        onClose={() => setExpandedProject(null)}
      />

      <AdminModal
        isOpen={adminOpen}
        initialTab={adminTab}
        config={config}
        onConfigSaved={(nextConfig) => setConfig(nextConfig)}
        onClose={() => setAdminOpen(false)}
      />
    </div>
  );
}
