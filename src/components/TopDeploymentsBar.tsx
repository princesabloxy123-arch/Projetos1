import { Code2 } from 'lucide-react';
import React from 'react';

const TICKER_ITEMS = [
  'Developer Deployments',
  'Projetos Raimundo Netto',
  'Developer Deployments',
  'Sistemas Web & Inteligência Artificial',
  'Developer Deployments',
  'Macapá · Brasil',
];

export const TopDeploymentsBar: React.FC = () => {
  return (
    <header
      aria-label="Developer Deployments"
      className="group w-full overflow-hidden border-b border-zinc-800/80 bg-zinc-950/95 py-2 select-none"
    >
      <div className="flex w-max items-center animate-marquee-ticker">
        {[0, 1].map((dupIndex) => (
          <div
            key={`ticker-half-${dupIndex}`}
            aria-hidden={dupIndex === 1}
            className="flex shrink-0 items-center"
          >
            {TICKER_ITEMS.map((label, idx) => {
              const isPrimary = label === 'Developer Deployments';
              return (
                <div
                  key={`ticker-item-${dupIndex}-${idx}`}
                  className="flex items-center gap-3 px-4"
                >
                  {isPrimary && (
                    <Code2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  )}
                  <span
                    className={`whitespace-nowrap font-mono text-[11px] sm:text-xs uppercase tracking-[0.2em] ${
                      isPrimary
                        ? 'font-semibold text-emerald-300'
                        : 'font-medium text-zinc-400'
                    }`}
                  >
                    {label}
                  </span>
                  <span className="text-[10px] text-zinc-700" aria-hidden="true">
                    /
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </header>
  );
};
