import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type { PortfolioConfig, ProjectItem } from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const PORTFOLIO_FILE = path.join(DATA_DIR, 'portfolio.json');
const AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const ALLOWED_VIDEO_MIMES: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-m4v': '.m4v',
};

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const DEFAULT_CONFIG: PortfolioConfig = {
  brandName: 'Vitrine Studio',
  topKicker: 'Apresentação',
  topTitle: 'Meus Projetos',
  topDescription: 'Raimundo Netto',
  videoUrl: '',
  videoPoster: '/src/assets/images/video_studio_poster_1796678147617.jpg',
  videoTitle: 'Apresentação dos Projetos',
  mirrorVideoOnSides: true,
  bottomTitle: 'Gostou do nosso trabalho?',
  bottomDescription:
    'Entre em contato diretamente pelo WhatsApp para conversar sobre o seu projeto.',
  whatsappNumber: '5596981153517',
  whatsappDisplay: '(96) 98115-3517',
  whatsappMessage: 'Olá! Vi seus projetos na vitrine e gostei muito do trabalho. Gostaria de conversar sobre um serviço!',
  whatsappCtaLabel: 'Falar no WhatsApp',
  projects: [],
};

interface StoredAuth {
  salt: string;
  hash: string;
  updatedAt: string;
}

function readPortfolio(): PortfolioConfig {
  try {
    if (!fs.existsSync(PORTFOLIO_FILE)) {
      fs.writeFileSync(PORTFOLIO_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf8');
      return DEFAULT_CONFIG;
    }
    const raw = fs.readFileSync(PORTFOLIO_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PortfolioConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      projects: Array.isArray(parsed.projects) ? parsed.projects : DEFAULT_CONFIG.projects,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function writePortfolio(config: PortfolioConfig): void {
  fs.writeFileSync(PORTFOLIO_FILE, JSON.stringify(config, null, 2), 'utf8');
}

function readStoredAuth(): StoredAuth | null {
  try {
    if (!fs.existsSync(AUTH_FILE)) {
      return null;
    }
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredAuth(password: string): void {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const payload: StoredAuth = {
    salt,
    hash: derived,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(payload, null, 2), 'utf8');
}

function verifyPassword(password: string): boolean {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    const a = crypto.createHash('sha256').update(password).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const stored = readStoredAuth();
  if (!stored) {
    return false;
  }
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

function signSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + TOKEN_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return false;
  }
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function sanitizeUrl(value: unknown, allowEmpty = true): string {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return allowEmpty ? '' : '';
  }
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    // Try prefixing https:// if user typed domain like meusite.vercel.app
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed) && !trimmed.includes(':')) {
      try {
        const withProto = new URL(`https://${trimmed}`);
        return withProto.toString();
      } catch {
        return '';
      }
    }
    return '';
  }
}

function sanitizeText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  return value.trim().slice(0, maxLen);
}

function sanitizeDigits(value: unknown, fallback: string): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const digits = value.replace(/\D/g, '').slice(0, 15);
  return digits.length >= 8 ? digits : fallback;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: true }));

  app.get('/api/portfolio', (_req: Request, res: Response) => {
    const config = readPortfolio();
    res.json(config);
  });

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envManaged = (process.env.ADMIN_PASSCODE || '').trim().length > 0;
    const configured = envManaged || readStoredAuth() !== null;
    res.json({ configured, envManaged });
  });

  app.post('/api/admin/setup', express.json({ limit: '16kb' }), (req: Request, res: Response) => {
    const envManaged = (process.env.ADMIN_PASSCODE || '').trim().length > 0;
    if (envManaged || readStoredAuth() !== null) {
      res.status(409).json({ error: 'A senha de administrador já foi configurada.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve ter entre 4 e 128 caracteres.' });
      return;
    }
    saveStoredAuth(password);
    const token = signSessionToken();
    res.json({ token });
  });

  app.post('/api/admin/login', express.json({ limit: '16kb' }), (req: Request, res: Response) => {
    const envManaged = (process.env.ADMIN_PASSCODE || '').trim().length > 0;
    if (!envManaged && readStoredAuth() === null) {
      res.status(400).json({ error: 'Crie sua senha de administrador primeiro.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password || !verifyPassword(password)) {
      res.status(401).json({ error: 'Senha incorreta.' });
      return;
    }
    const token = signSessionToken();
    res.json({ token });
  });

  app.put('/api/admin/config', requireAdmin, express.json({ limit: '512kb' }), (req: Request, res: Response) => {
    const body = req.body as Partial<PortfolioConfig>;
    const current = readPortfolio();

    const sanitizedProjects: ProjectItem[] = Array.isArray(body.projects)
      ? body.projects.slice(0, 40).map((item, index) => {
          const validUrl = sanitizeUrl(item?.url, false);
          return {
            id: sanitizeText(item?.id, 64, `proj-${Date.now()}-${index}`),
            title: sanitizeText(item?.title, 80, `Projeto ${index + 1}`),
            url: validUrl || 'https://example.com',
            side: item?.side === 'right' ? 'right' : item?.side === 'left' ? 'left' : 'both',
            category: sanitizeText(item?.category, 40, 'Web App'),
            description: sanitizeText(item?.description, 260, ''),
            thumbnailUrl: sanitizeUrl(item?.thumbnailUrl, true),
            previewMode: item?.previewMode === 'poster' ? 'poster' : 'live',
            visible: typeof item?.visible === 'boolean' ? item.visible : true,
            order: typeof item?.order === 'number' && Number.isFinite(item.order) ? item.order : index + 1,
          };
        })
      : current.projects;

    const nextConfig: PortfolioConfig = {
      brandName: sanitizeText(body.brandName, 50, current.brandName) || 'Vitrine Studio',
      topKicker: sanitizeText(body.topKicker, 60, current.topKicker),
      topTitle: sanitizeText(body.topTitle, 120, current.topTitle) || current.topTitle,
      topDescription: sanitizeText(body.topDescription, 600, current.topDescription),
      videoUrl: sanitizeUrl(body.videoUrl, true),
      videoPoster: sanitizeUrl(body.videoPoster, true) || current.videoPoster,
      videoTitle: sanitizeText(body.videoTitle, 120, current.videoTitle),
      mirrorVideoOnSides:
        typeof body.mirrorVideoOnSides === 'boolean'
          ? body.mirrorVideoOnSides
          : current.mirrorVideoOnSides,
      bottomTitle: sanitizeText(body.bottomTitle, 120, current.bottomTitle),
      bottomDescription: sanitizeText(body.bottomDescription, 1000, current.bottomDescription),
      whatsappNumber: sanitizeDigits(body.whatsappNumber, current.whatsappNumber),
      whatsappDisplay: sanitizeText(body.whatsappDisplay, 32, current.whatsappDisplay) || '(96) 98115-3517',
      whatsappMessage: sanitizeText(body.whatsappMessage, 300, current.whatsappMessage),
      whatsappCtaLabel: sanitizeText(body.whatsappCtaLabel, 40, current.whatsappCtaLabel) || 'Falar no WhatsApp',
      projects: sanitizedProjects,
    };

    writePortfolio(nextConfig);
    res.json(nextConfig);
  });

  app.post(
    '/api/admin/upload-video',
    requireAdmin,
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'],
      limit: '80mb',
    }),
    (req: Request, res: Response) => {
      const contentType = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const ext = ALLOWED_VIDEO_MIMES[contentType];
      if (!ext) {
        res.status(400).json({ error: 'Formato de vídeo não suportado. Envie MP4, WebM ou MOV.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Arquivo de vídeo vazio.' });
        return;
      }

      const fileName = `apresentacao-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, fileName);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Caminho de arquivo inválido.' });
        return;
      }

      fs.writeFileSync(targetPath, req.body);

      // Clean up older uploaded presentation video if it exists inside uploads/
      const current = readPortfolio();
      if (current.videoUrl.startsWith('/uploads/')) {
        const oldName = path.basename(current.videoUrl);
        const oldPath = path.resolve(UPLOADS_DIR, oldName);
        if (oldPath.startsWith(UPLOADS_DIR + path.sep) && oldPath !== targetPath && fs.existsSync(oldPath)) {
          try {
            fs.unlinkSync(oldPath);
          } catch {
            // ignore cleanup failure
          }
        }
      }

      const publicUrl = `/uploads/${fileName}`;
      res.json({ url: publicUrl });
    }
  );

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
