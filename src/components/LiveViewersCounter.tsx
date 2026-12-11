import { TrendingUp, Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';

const STORAGE_KEY = 'vitrine_live_viewers_cycle_v1';
const BASE_COUNT = 7;
const ALT_START_COUNTS = [7, 10] as const;
const MAX_COUNT = 80;
const MAX_CYCLES = 8;
const STEP_POOL = [1, 2, 4, 5] as const;
const TICK_INTERVAL_MS = 15000;

interface LiveViewersState {
  count: number;
  lastStep: number;
  completedCycles: number;
  bag: number[];
}

function shuffleSteps(): number[] {
  const arr: number[] = [...STEP_POOL];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createNormalConfigState(): LiveViewersState {
  return {
    count: BASE_COUNT,
    lastStep: 0,
    completedCycles: 0,
    bag: shuffleSteps(),
  };
}

function readInitialState(): LiveViewersState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LiveViewersState>;
      if (
        parsed &&
        typeof parsed.count === 'number' &&
        parsed.count >= BASE_COUNT &&
        parsed.count <= MAX_COUNT &&
        typeof parsed.completedCycles === 'number' &&
        parsed.completedCycles >= 0 &&
        parsed.completedCycles < MAX_CYCLES
      ) {
        const validBag = Array.isArray(parsed.bag)
          ? parsed.bag.filter((n): n is number => STEP_POOL.includes(n as 1 | 2 | 4 | 5))
          : [];
        return {
          count: Math.round(parsed.count),
          lastStep: typeof parsed.lastStep === 'number' ? parsed.lastStep : 0,
          completedCycles: Math.floor(parsed.completedCycles),
          bag: validBag.length > 0 ? validBag : shuffleSteps(),
        };
      }
    }
  } catch {
    // ignore storage read errors
  }
  return createNormalConfigState();
}

export const LiveViewersCounter: React.FC = () => {
  const [state, setState] = useState<LiveViewersState>(() => readInitialState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage write errors
    }
  }, [state]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setState((prev) => {
        // Reached 80: complete this climb, or reset back to normal config after 8 full cycles
        if (prev.count >= MAX_COUNT) {
          const nextCompleted = prev.completedCycles + 1;
          if (nextCompleted >= MAX_CYCLES) {
            return createNormalConfigState();
          }
          const nextStart =
            ALT_START_COUNTS[Math.floor(Math.random() * ALT_START_COUNTS.length)];
          return {
            count: nextStart,
            lastStep: 0,
            completedCycles: nextCompleted,
            bag: shuffleSteps(),
          };
        }

        const currentBag = prev.bag.length > 0 ? [...prev.bag] : shuffleSteps();
        const step = currentBag.shift() ?? 1;
        const nextCount = Math.min(MAX_COUNT, prev.count + step);

        return {
          count: nextCount,
          lastStep: nextCount - prev.count,
          completedCycles: prev.completedCycles,
          bag: currentBag,
        };
      });
    }, TICK_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, []);

  const progressPct = Math.round((state.count / MAX_COUNT) * 100);

  return (
    <section
      aria-label="Visualizador de pessoas ao vivo"
      className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/90 bg-zinc-900/60 px-4 py-2.5 shadow-sm"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-300">
          <Users className="h-4 w-4" />
        </div>

        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-display text-sm sm:text-base font-bold tracking-tight text-white tabular-nums">
            {state.count} {state.count === 1 ? 'pessoa ao vivo' : 'pessoas ao vivo'}
          </span>

          {state.lastStep > 0 && (
            <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-medium text-emerald-400 tabular-nums">
              <TrendingUp className="h-3 w-3" />
              <span>+{state.lastStep}</span>
            </span>
          )}
        </div>
      </div>

      <div className="hidden sm:flex items-center gap-2 shrink-0">
        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
          {state.count}/{MAX_COUNT}
        </span>
      </div>
    </section>
  );
};
