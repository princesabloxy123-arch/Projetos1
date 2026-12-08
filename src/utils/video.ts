export interface ParsedVideo {
  kind: 'youtube' | 'vimeo' | 'direct' | 'none';
  src: string;
}

export function isSafeHttpOrRelativeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseVideoSource(rawUrl: string): ParsedVideo {
  const url = rawUrl.trim();
  if (!url || !isSafeHttpOrRelativeUrl(url)) {
    return { kind: 'none', src: '' };
  }

  if (url.startsWith('/uploads/')) {
    return { kind: 'direct', src: url };
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    // YouTube watch, short, embed, youtu.be
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/embed/')) {
        return {
          kind: 'youtube',
          src: `https://www.youtube.com${parsed.pathname}?rel=0&enablejsapi=1`,
        };
      }
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.split('/')[2];
        if (id) {
          return {
            kind: 'youtube',
            src: `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0&enablejsapi=1`,
          };
        }
      }
      const v = parsed.searchParams.get('v');
      if (v) {
        return {
          kind: 'youtube',
          src: `https://www.youtube.com/embed/${encodeURIComponent(v)}?rel=0&enablejsapi=1`,
        };
      }
    }

    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (id) {
        return {
          kind: 'youtube',
          src: `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0&enablejsapi=1`,
        };
      }
    }

    // Vimeo
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = parsed.pathname.match(/\/(\d+)/);
      if (match?.[1]) {
        return { kind: 'vimeo', src: `https://player.vimeo.com/video/${match[1]}?api=1` };
      }
    }

    return { kind: 'direct', src: parsed.toString() };
  } catch {
    return { kind: 'none', src: '' };
  }
}

export function getYoutubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/')[2] || null;
      }
      return parsed.searchParams.get('v');
    }
    if (host === 'youtu.be') {
      return parsed.pathname.replace(/^\//, '').split('/')[0] || null;
    }
    return null;
  } catch {
    return null;
  }
}

export function getDisplayHost(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, '') + (parsed.pathname !== '/' ? parsed.pathname : '');
  } catch {
    return rawUrl;
  }
}

export function buildWhatsappHref(phoneDigits: string, message: string): string {
  const digits = phoneDigits.replace(/\D/g, '') || '5596981153517';
  const normalized = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  const text = message.trim() || 'Olá! Vi seus projetos e gostaria de saber mais.';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}
