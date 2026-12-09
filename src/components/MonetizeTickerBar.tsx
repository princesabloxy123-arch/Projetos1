import { BadgeDollarSign, DollarSign } from 'lucide-react';
import React from 'react';

const MONETIZE_SLOGANS = [
  'Gere receita com Seus projetos · Monetiza Ads',
  'R$ · Gere receita com Seus projetos · Monetiza Ads',
  'Gere receita com Seus projetos · Monetiza Ads',
  '$ · Gere receita com Seus projetos · Monetiza Ads',
];

export const MonetizeTickerBar: React.FC = () => {
  return (
    <section
      aria-label="Gere receita com seus projetos Monetiza Ads"
      className="group w-full overflow-hidden rounded-xl border border-emerald-500/35 bg-gradient-to-r from-emerald-950/45 via-zinc-900/95 to-emerald-950/45 py-2.5 shadow-lg select-none"
    >
      <div className="flex w-max items-center animate-marquee-ticker">
        {[0, 1].map((dupIndex) => (
          <div
            key={`monetize-half-${dupIndex}`}
            aria-hidden={dupIndex === 1}
            className="flex shrink-0 items-center"
          >
            {MONETIZE_SLOGANS.map((text, idx) => (
              <div
                key={`monetize-item-${dupIndex}-${idx}`}
                className="flex items-center gap-2.5 px-5"
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-amber-400/40 bg-amber-500/15 text-amber-300">
                  <BadgeDollarSign className="h-3.5 w-3.5" />
                </span>
                <span className="whitespace-nowrap font-display text-xs sm:text-sm font-semibold tracking-wide text-emerald-200">
                  {text}
                </span>
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                  <DollarSign className="h-3 w-3" />
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
};
