import { Gamepad2, ShieldCheck } from 'lucide-react';
import React from 'react';

const GAMES_SLOGANS = [
  'Em breve na plataforma de jogos para 2027 · Já com instalador totalmente privado · A Comunidade de Jogos (Raimundo Netto)',
  '2027 · A Comunidade de Jogos (Raimundo Netto) · Instalador totalmente privado e exclusivo',
  'Em breve na plataforma de jogos para 2027 · Já com instalador totalmente privado · A Comunidade de Jogos (Raimundo Netto)',
];

export const GamesCommunityTickerBar: React.FC = () => {
  return (
    <section
      aria-label="Em breve na plataforma de jogos para 2027 A Comunidade de Jogos Raimundo Netto"
      className="group relative w-full overflow-hidden rounded-xl border border-sky-400/50 bg-gradient-to-r from-sky-950/55 via-zinc-900/95 to-blue-950/55 py-3 shadow-[0_0_24px_rgba(56,189,248,0.2)] select-none"
    >
      <div className="flex w-max items-center animate-marquee-ticker-slow">
        {[0, 1].map((dupIndex) => (
          <div
            key={`games-half-${dupIndex}`}
            aria-hidden={dupIndex === 1}
            className="flex shrink-0 items-center"
          >
            {GAMES_SLOGANS.map((text, idx) => (
              <div
                key={`games-item-${dupIndex}-${idx}`}
                className="flex items-center gap-3 px-6"
              >
                {/* Blue Notification Light Beacon */}
                <span
                  aria-hidden="true"
                  className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center"
                >
                  <span className="absolute inset-0 rounded-full bg-sky-400/55 blur-[3px] animate-blue-beacon" />
                  <span className="relative h-2.5 w-2.5 rounded-full bg-sky-300 shadow-[0_0_12px_#38bdf8]" />
                </span>

                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-sky-400/45 bg-sky-500/20 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.25)]">
                  <Gamepad2 className="h-4 w-4" />
                </span>

                <span className="whitespace-nowrap font-display text-sm sm:text-base md:text-lg font-bold tracking-wide text-sky-100 drop-shadow-[0_1px_6px_rgba(56,189,248,0.25)]">
                  {text}
                </span>

                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/15 text-sky-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
};
