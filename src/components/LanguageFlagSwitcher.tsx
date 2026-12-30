import React, { useCallback, useEffect, useRef, useState } from 'react';

export type SupportedLang = 'pt' | 'en' | 'es' | 'fr';

interface LangOption {
  code: SupportedLang;
  shortLabel: string;
  label: string;
  htmlLang: string;
}

const LANGUAGES: LangOption[] = [
  { code: 'pt', shortLabel: 'PT', label: 'Português', htmlLang: 'pt-BR' },
  { code: 'en', shortLabel: 'EN', label: 'English (Inglês)', htmlLang: 'en' },
  { code: 'es', shortLabel: 'ES', label: 'Español (Espanhol)', htmlLang: 'es' },
  { code: 'fr', shortLabel: 'FR', label: 'Français (Francês)', htmlLang: 'fr' },
];

const STORAGE_KEY = 'vitrine_lang_v1';
const SCRIPT_ID = 'google-translate-script';

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement: new (
          options: {
            pageLanguage: string;
            includedLanguages: string;
            autoDisplay: boolean;
            layout?: number;
          },
          elementId: string
        ) => unknown;
      };
    };
    __googleTranslateElementInit?: () => void;
  }
}

function getStoredLang(): SupportedLang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'pt' || saved === 'en' || saved === 'es' || saved === 'fr') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  const match = document.cookie.match(/(?:^|;\s*)googtrans=\/[a-z-]+\/([a-z-]+)/i);
  if (match) {
    const code = match[1].toLowerCase();
    if (code === 'en' || code === 'es' || code === 'fr') {
      return code;
    }
  }
  return 'pt';
}

function setGoogTransCookie(targetLang: SupportedLang): void {
  const host = window.location.hostname;
  const parts = host.split('.');
  const domains: (string | null)[] = [null, host];
  if (parts.length >= 2) {
    domains.push(`.${parts.slice(-2).join('.')}`);
  }

  for (const domain of domains) {
    const domainAttr = domain ? `; domain=${domain}` : '';
    if (targetLang === 'pt') {
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}; SameSite=Lax`;
    } else {
      document.cookie = `googtrans=/pt/${targetLang}; path=/${domainAttr}; SameSite=Lax`;
    }
  }
}

const FlagIcon: React.FC<{ code: SupportedLang }> = ({ code }) => {
  if (code === 'pt') {
    return (
      <svg
        viewBox="0 0 24 16"
        className="h-2.5 w-4 rounded-[2px] shadow-[0_0_0_1px_rgba(255,255,255,0.2)] shrink-0"
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#009B3A" />
        <polygon points="12,2 22,8 12,14 2,8" fill="#FEDF00" />
        <circle cx="12" cy="8" r="3.4" fill="#002776" />
        <path
          d="M8.8 7.5c2.1-.6 4.4-.5 6.4.4"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="0.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (code === 'en') {
    return (
      <svg
        viewBox="0 0 24 16"
        className="h-2.5 w-4 rounded-[2px] shadow-[0_0_0_1px_rgba(255,255,255,0.2)] shrink-0"
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#FFFFFF" />
        <rect y="0" width="24" height="2" fill="#B22234" />
        <rect y="4" width="24" height="2" fill="#B22234" />
        <rect y="8" width="24" height="2" fill="#B22234" />
        <rect y="12" width="24" height="2" fill="#B22234" />
        <rect y="14" width="24" height="2" fill="#B22234" />
        <rect width="10.5" height="9" fill="#3C3B6E" />
        <circle cx="2.3" cy="2" r="0.65" fill="#FFFFFF" />
        <circle cx="5.2" cy="2" r="0.65" fill="#FFFFFF" />
        <circle cx="8.1" cy="2" r="0.65" fill="#FFFFFF" />
        <circle cx="3.7" cy="4.4" r="0.65" fill="#FFFFFF" />
        <circle cx="6.6" cy="4.4" r="0.65" fill="#FFFFFF" />
        <circle cx="2.3" cy="6.8" r="0.65" fill="#FFFFFF" />
        <circle cx="5.2" cy="6.8" r="0.65" fill="#FFFFFF" />
        <circle cx="8.1" cy="6.8" r="0.65" fill="#FFFFFF" />
      </svg>
    );
  }

  if (code === 'es') {
    return (
      <svg
        viewBox="0 0 24 16"
        className="h-2.5 w-4 rounded-[2px] shadow-[0_0_0_1px_rgba(255,255,255,0.2)] shrink-0"
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#AA151B" />
        <rect y="4" width="24" height="8" fill="#F1BF00" />
        <rect x="5" y="6" width="2.6" height="4" rx="0.8" fill="#AA151B" />
        <rect x="5.5" y="6.6" width="1.6" height="2.6" rx="0.4" fill="#F1BF00" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 16"
      className="h-2.5 w-4 rounded-[2px] shadow-[0_0_0_1px_rgba(255,255,255,0.2)] shrink-0"
      aria-hidden="true"
    >
      <rect width="8" height="16" fill="#002395" />
      <rect x="8" width="8" height="16" fill="#FFFFFF" />
      <rect x="16" width="8" height="16" fill="#ED2939" />
    </svg>
  );
};

export const LanguageFlagSwitcher: React.FC = () => {
  const [activeLang, setActiveLang] = useState<SupportedLang>(() =>
    typeof window === 'undefined' ? 'pt' : getStoredLang()
  );
  const [loadingLang, setLoadingLang] = useState<SupportedLang | null>(null);
  const pendingLangRef = useRef<SupportedLang | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const clearPoll = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const applyComboLanguage = useCallback((lang: SupportedLang): boolean => {
    const combo = document.querySelector<HTMLSelectElement>('.goog-te-combo');
    if (!combo) return false;
    const targetValue = lang === 'pt' ? '' : lang;
    combo.value = targetValue;
    combo.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }, []);

  const ensureGoogleTranslateLoaded = useCallback(
    (targetLang: SupportedLang) => {
      pendingLangRef.current = targetLang;
      setLoadingLang(targetLang);

      const startPolling = () => {
        clearPoll();
        let attempts = 0;
        pollTimerRef.current = window.setInterval(() => {
          attempts += 1;
          const desired = pendingLangRef.current;
          if (!desired) {
            clearPoll();
            setLoadingLang(null);
            return;
          }
          if (applyComboLanguage(desired)) {
            clearPoll();
            setLoadingLang(null);
            return;
          }
          if (attempts >= 35) {
            clearPoll();
            setLoadingLang(null);
          }
        }, 120);
      };

      if (document.querySelector('.goog-te-combo')) {
        applyComboLanguage(targetLang);
        setLoadingLang(null);
        return;
      }

      if (window.google?.translate?.TranslateElement) {
        const container = document.getElementById('google_translate_element');
        if (container && container.childElementCount === 0) {
          new window.google.translate.TranslateElement(
            {
              pageLanguage: 'pt',
              includedLanguages: 'pt,en,es,fr',
              autoDisplay: false,
            },
            'google_translate_element'
          );
        }
        startPolling();
        return;
      }

      window.__googleTranslateElementInit = () => {
        if (!window.google?.translate?.TranslateElement) return;
        const container = document.getElementById('google_translate_element');
        if (container && container.childElementCount === 0) {
          new window.google.translate.TranslateElement(
            {
              pageLanguage: 'pt',
              includedLanguages: 'pt,en,es,fr',
              autoDisplay: false,
            },
            'google_translate_element'
          );
        }
        startPolling();
      };

      if (!document.getElementById(SCRIPT_ID)) {
        const script = document.createElement('script');
        script.id = SCRIPT_ID;
        script.src =
          'https://translate.google.com/translate_a/element.js?cb=__googleTranslateElementInit';
        script.async = true;
        script.onerror = () => {
          clearPoll();
          setLoadingLang(null);
        };
        document.body.appendChild(script);
      } else {
        startPolling();
      }
    },
    [applyComboLanguage]
  );

  // Restore saved non-Portuguese language lazily after initial paint
  useEffect(() => {
    const saved = getStoredLang();
    if (saved === 'pt') return;
    let idleId: number | undefined;
    let timerId: number | undefined;
    const restore = () => {
      setGoogTransCookie(saved);
      document.documentElement.lang =
        LANGUAGES.find((l) => l.code === saved)?.htmlLang ?? 'pt-BR';
      ensureGoogleTranslateLoaded(saved);
    };

    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(restore, { timeout: 900 });
    } else {
      timerId = window.setTimeout(restore, 500);
    }

    return () => {
      clearPoll();
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, [ensureGoogleTranslateLoaded]);

  useEffect(() => () => clearPoll(), []);

  const handleSelectLang = (lang: SupportedLang) => {
    const meta = LANGUAGES.find((l) => l.code === lang);
    setActiveLang(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    setGoogTransCookie(lang);
    document.documentElement.lang = meta?.htmlLang ?? 'pt-BR';

    if (lang === 'pt') {
      pendingLangRef.current = null;
      clearPoll();
      setLoadingLang(null);
      const isTranslated =
        document.documentElement.classList.contains('translated-ltr') ||
        document.documentElement.classList.contains('translated-rtl');
      if (isTranslated) {
        window.location.reload();
      } else {
        applyComboLanguage('pt');
      }
      return;
    }

    ensureGoogleTranslateLoaded(lang);
  };

  return (
    <aside
      aria-label="Tradutor de idiomas"
      className="notranslate fixed right-1.5 sm:right-2 top-[62%] sm:top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-1 rounded-xl border border-amber-500/40 bg-black/90 p-1 shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
      role="group"
    >
      <div id="google_translate_element" className="hidden" aria-hidden="true" />
      {LANGUAGES.map((lang) => {
        const isActive = activeLang === lang.code;
        const isLoading = loadingLang === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => handleSelectLang(lang.code)}
            aria-label={`Traduzir para ${lang.label}`}
            aria-pressed={isActive}
            title={lang.label}
            className={`inline-flex flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1 text-[8px] font-bold uppercase leading-none tracking-wide transition-colors cursor-pointer ${
              isActive
                ? 'border-amber-400 bg-amber-400/25 text-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.3)]'
                : 'border-amber-500/20 bg-zinc-900/90 text-zinc-300 hover:border-amber-400/60 hover:text-amber-200'
            } ${isLoading ? 'animate-pulse' : ''}`}
          >
            <FlagIcon code={lang.code} />
            <span>{lang.shortLabel}</span>
          </button>
        );
      })}
    </aside>
  );
};
