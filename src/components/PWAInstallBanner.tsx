import { Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import React, { useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

const DISMISS_KEY = 'vitrine_pwa_banner_dismissed_v1';

export const PWAInstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isEmbedded, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const currentHref = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <>
      <div
        role="region"
        aria-label="Instalador do aplicativo"
        className="w-full border-b border-zinc-200 bg-white px-3 py-2"
      >
        <div className="mx-auto flex max-w-3xl items-center justify-center">
          <div className="flex w-full sm:w-auto items-center justify-between sm:justify-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Glowing emerald notification light */}
              <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-600 shadow-[0_0_10px_rgba(5,150,105,0.45)]" />
              </span>

              <div className="min-w-0 text-left">
                <p className="truncate text-xs font-semibold text-zinc-900">
                  Instalar App — Projetos Raimundo Netto
                </p>
                <p className="hidden sm:block text-[11px] text-emerald-800">
                  {isInstallable
                    ? 'Pronto para instalar na tela inicial do seu aparelho'
                    : 'Adicione na tela inicial para abrir em tela cheia'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Instalar App</span>
              </button>

              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Ocultar aviso de instalação"
                title="Ocultar"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 transition-colors hover:border-zinc-300 hover:text-zinc-900"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Como instalar o aplicativo"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <Smartphone className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    Instalar no Celular ou PC
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Projetos Raimundo Netto
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fechar instruções"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs leading-relaxed text-zinc-700">
                <p className="flex items-center gap-2 font-semibold text-emerald-700">
                  <Share className="h-3.5 w-3.5" />
                  <span>No iPhone ou iPad (Safari):</span>
                </p>
                <p>
                  1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
                </p>
                <p>
                  2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs leading-relaxed text-zinc-700">
                <p className="font-semibold text-emerald-700">
                  No Android (Chrome) ou Computador (Chrome / Edge):
                </p>
                <p>
                  1. Clique no ícone de <strong>Instalar</strong> na barra de endereço ou abra o menu <strong>⋮</strong> do navegador.
                </p>
                <p>
                  2. Toque em <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.
                </p>
                {isEmbedded && (
                  <p className="pt-1 text-[11px] text-zinc-500">
                    Você está vendo em janela incorporada. Abra em uma nova aba do navegador para ativar a instalação direta.
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isEmbedded && (
                <a
                  href={currentHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Abrir no Navegador</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 shadow-lg"
    >
      <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
      <span>Modo offline — exibindo dados em cache</span>
    </div>
  );
};
