import type { AnalyticsEventInput, AnalyticsEventType } from '../types';

const GEO_CACHE_KEY = 'vitrine_coarse_region_v1';
const PV_SESSION_KEY = 'vitrine_pv_logged_v1';

export function getDeviceInfo(): Pick<AnalyticsEventInput, 'deviceType' | 'os' | 'browser'> {
  if (typeof navigator === 'undefined') {
    return { deviceType: 'Computador', os: 'Outro', browser: 'Outro' };
  }

  const ua = navigator.userAgent || '';

  let deviceType: 'Celular' | 'Tablet' | 'Computador' = 'Computador';
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) {
    deviceType = 'Tablet';
  } else if (/Mobile|iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry/i.test(ua)) {
    deviceType = 'Celular';
  }

  let os = 'Outro';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Outro';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\/|CriOS\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\/|FxiOS\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return { deviceType, os, browser };
}

function getLocalTimezoneRegion(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (!tz) return 'Brasil';
    const cityPart = tz.split('/').pop()?.replace(/_/g, ' ') || tz;
    return `Fuso ${cityPart}`.slice(0, 80);
  } catch {
    return 'Brasil';
  }
}

let cachedRegionPromise: Promise<string> | null = null;

export async function resolveCoarseRegion(): Promise<string> {
  try {
    const saved = sessionStorage.getItem(GEO_CACHE_KEY);
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }

  if (!cachedRegionPromise) {
    cachedRegionPromise = (async () => {
      try {
        const res = await fetch('/api/analytics/geo', { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = (await res.json()) as {
            city?: string;
            region?: string;
            country?: string;
          };
          const parts = [data.city, data.region, data.country]
            .map((v) => (typeof v === 'string' ? v.trim() : ''))
            .filter(Boolean);
          if (parts.length > 0) {
            const label = parts.join(', ').slice(0, 80);
            try {
              sessionStorage.setItem(GEO_CACHE_KEY, label);
            } catch {
              // ignore storage errors
            }
            return label;
          }
        }
      } catch {
        // Static hosting or no geo proxy headers available
      }
      const fallback = getLocalTimezoneRegion();
      try {
        sessionStorage.setItem(GEO_CACHE_KEY, fallback);
      } catch {
        // ignore storage errors
      }
      return fallback;
    })();
  }

  return cachedRegionPromise;
}

export async function trackAnalyticsEvent(
  eventType: AnalyticsEventType,
  targetTitle: string
): Promise<void> {
  try {
    const device = getDeviceInfo();
    const regionLabel = await resolveCoarseRegion();
    const payload: AnalyticsEventInput = {
      eventType,
      targetTitle: (targetTitle.trim() || 'Vitrine Principal').slice(0, 80),
      deviceType: device.deviceType,
      os: device.os,
      browser: device.browser,
      regionLabel,
    };

    void import('../firebase')
      .then(({ submitAnalyticsEvent }) => submitAnalyticsEvent(payload))
      .catch(() => {
        // Never disrupt visitor browsing if analytics write fails
      });

    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      // Express endpoint unavailable on static hosting
    });
  } catch {
    // Ignore analytics errors
  }
}

export function trackPageViewOncePerSession(): void {
  try {
    if (sessionStorage.getItem(PV_SESSION_KEY)) return;
    sessionStorage.setItem(PV_SESSION_KEY, '1');
  } catch {
    // Proceed if sessionStorage is unavailable
  }
  void trackAnalyticsEvent('page_view', 'Vitrine Principal');
}
