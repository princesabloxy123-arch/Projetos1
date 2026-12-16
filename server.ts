import { execFileSync } from 'child_process';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type {
  AnalyticsEventRecord,
  AnalyticsEventType,
  PortfolioConfig,
  ProjectItem,
} from './src/types.ts';
import { registerFacebookAgentRoutes } from './server/fbAgent.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const PORTFOLIO_FILE = path.join(DATA_DIR, 'portfolio.json');
const AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const ANALYTICS_FILE = path.join(DATA_DIR, 'analytics.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const ALLOWED_VIDEO_MIMES: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-m4v': '.m4v',
  'video/3gpp': '.3gp',
  'video/3gpp2': '.3gp',
  'video/x-matroska': '.mkv',
  'video/ogg': '.ogv',
};

const ALLOWED_VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
  '.3gp',
  '.mkv',
  '.ogv',
]);

const MAX_VIDEO_BYTES = 85 * 1024 * 1024;

interface ChunkUploadSession {
  tempPath: string;
  ext: string;
  totalChunks: number;
  receivedChunks: number;
  totalBytes: number;
  expiresAt: number;
}

const chunkUploadSessions = new Map<string, ChunkUploadSession>();

function resolveVideoExtension(rawMimeType: unknown, rawFileName?: unknown): string | null {
  const mime = typeof rawMimeType === 'string'
    ? rawMimeType.split(';')[0].trim().toLowerCase()
    : '';
  if (mime && ALLOWED_VIDEO_MIMES[mime]) {
    return ALLOWED_VIDEO_MIMES[mime];
  }
  const fileExt = typeof rawFileName === 'string'
    ? path.extname(rawFileName.trim()).toLowerCase()
    : '';
  if (fileExt && ALLOWED_VIDEO_EXTENSIONS.has(fileExt)) {
    return fileExt;
  }
  if (mime.startsWith('video/')) {
    return '.mp4';
  }
  return null;
}

function cleanupOldUploadedVideo(targetPath: string): void {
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
}

function pruneExpiredUploadSessions(): void {
  const now = Date.now();
  for (const [id, session] of chunkUploadSessions.entries()) {
    if (session.expiresAt <= now) {
      chunkUploadSessions.delete(id);
      try {
        if (fs.existsSync(session.tempPath)) {
          fs.unlinkSync(session.tempPath);
        }
      } catch {
        // ignore cleanup failure
      }
    }
  }
}

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const DEFAULT_CONFIG: PortfolioConfig = {
  brandName: 'Vitrine Studio',
  topKicker: 'Apresentação',
  topTitle: 'Meus Projetos',
  topDescription: 'Raimundo Netto',
  videoUrl: '/uploads/apresentacao-oficial.mp4',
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

function findNewestUploadedVideo(): string {
  try {
    const entries = fs.readdirSync(UPLOADS_DIR)
      .filter((name) => !name.endsWith('.part') && ALLOWED_VIDEO_EXTENSIONS.has(path.extname(name).toLowerCase()))
      .map((name) => {
        const full = path.join(UPLOADS_DIR, name);
        const stat = fs.statSync(full);
        return { name, size: stat.size, mtimeMs: stat.mtimeMs };
      })
      .filter((item) => item.size > 0)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    return entries.length > 0 ? `/uploads/${entries[0].name}` : '';
  } catch {
    return '';
  }
}

function readPortfolio(): PortfolioConfig {
  try {
    if (!fs.existsSync(PORTFOLIO_FILE)) {
      const initialVideo = findNewestUploadedVideo();
      const initial = { ...DEFAULT_CONFIG, videoUrl: initialVideo };
      fs.writeFileSync(PORTFOLIO_FILE, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(PORTFOLIO_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PortfolioConfig>;
    let resolvedVideoUrl = typeof parsed.videoUrl === 'string' ? parsed.videoUrl : DEFAULT_CONFIG.videoUrl;
    if (resolvedVideoUrl.startsWith('/uploads/')) {
      const filePath = path.resolve(UPLOADS_DIR, path.basename(resolvedVideoUrl));
      if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
        resolvedVideoUrl = findNewestUploadedVideo();
      }
    } else if (!resolvedVideoUrl) {
      resolvedVideoUrl = findNewestUploadedVideo();
    }
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      videoUrl: resolvedVideoUrl,
      projects: Array.isArray(parsed.projects) ? parsed.projects : DEFAULT_CONFIG.projects,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function writePortfolio(config: PortfolioConfig): void {
  fs.writeFileSync(PORTFOLIO_FILE, JSON.stringify(config, null, 2), 'utf8');
}

function readAnalytics(): AnalyticsEventRecord[] {
  try {
    if (!fs.existsSync(ANALYTICS_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(ANALYTICS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnalyticsEventRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAnalytics(events: AnalyticsEventRecord[]): void {
  fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(events.slice(0, 300), null, 2), 'utf8');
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

const LOGIN_RATE_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;
const loginFailuresByIp = new Map<string, { count: number; resetAt: number }>();

function getClientIpKey(req: Request): string {
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function isLoginRateLimited(req: Request): boolean {
  const key = getClientIpKey(req);
  const now = Date.now();
  const entry = loginFailuresByIp.get(key);
  if (!entry) return false;
  if (entry.resetAt <= now) {
    loginFailuresByIp.delete(key);
    return false;
  }
  return entry.count >= LOGIN_MAX_FAILURES;
}

function recordLoginFailure(req: Request): void {
  const key = getClientIpKey(req);
  const now = Date.now();
  const entry = loginFailuresByIp.get(key);
  if (!entry || entry.resetAt <= now) {
    loginFailuresByIp.set(key, { count: 1, resetAt: now + LOGIN_RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearLoginFailures(req: Request): void {
  loginFailuresByIp.delete(getClientIpKey(req));
}

function signSessionToken(): string {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      iat: now,
      exp: now + TOKEN_TTL_MS,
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
      iat?: number;
      exp?: number;
    };
    if (decoded.role !== 'admin' || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return false;
    }
    const stored = readStoredAuth();
    if (stored && typeof decoded.iat === 'number') {
      const updatedMs = Date.parse(stored.updatedAt);
      if (Number.isFinite(updatedMs) && decoded.iat < updatedMs) {
        return false;
      }
    }
    return true;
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
  app.set('trust proxy', 1);

  app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: true }));

  app.get('/api/portfolio', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const config = readPortfolio();
    res.json(config);
  });

  app.get('/api/analytics/geo', (req: Request, res: Response) => {
    const readHeader = (name: string): string => {
      const val = req.headers[name];
      if (typeof val !== 'string') return '';
      const trimmed = val.trim();
      if (!trimmed || trimmed.toLowerCase() === 'unknown' || trimmed === '?') return '';
      return trimmed.slice(0, 40);
    };

    const city =
      readHeader('x-appengine-city') ||
      readHeader('cf-ipcity') ||
      readHeader('x-vercel-ip-city');
    const region =
      readHeader('x-appengine-region') ||
      readHeader('x-vercel-ip-country-region');
    const country =
      readHeader('x-appengine-country') ||
      readHeader('cf-ipcountry') ||
      readHeader('x-vercel-ip-country');

    res.setHeader('Cache-Control', 'no-store');
    res.json({ city, region, country });
  });

  app.post('/api/analytics/event', express.json({ limit: '8kb' }), (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const allowedTypes = new Set<AnalyticsEventType>([
      'page_view',
      'project_open',
      'whatsapp_click',
      'video_play',
      'flash_cinema',
      'chat_open',
    ]);
    const rawType = typeof body?.eventType === 'string' ? body.eventType : '';
    const eventType: AnalyticsEventType = allowedTypes.has(rawType as AnalyticsEventType)
      ? (rawType as AnalyticsEventType)
      : 'page_view';

    const rawDevice = body?.deviceType;
    const deviceType: 'Celular' | 'Tablet' | 'Computador' =
      rawDevice === 'Celular' || rawDevice === 'Tablet' ? rawDevice : 'Computador';

    const nowMs = Date.now();
    const record: AnalyticsEventRecord = {
      id: `srv-${nowMs}-${crypto.randomBytes(4).toString('hex')}`,
      eventType,
      targetTitle: sanitizeText(body?.targetTitle, 80, 'Vitrine Principal') || 'Vitrine Principal',
      deviceType,
      os: sanitizeText(body?.os, 30, 'Outro') || 'Outro',
      browser: sanitizeText(body?.browser, 30, 'Outro') || 'Outro',
      regionLabel: sanitizeText(body?.regionLabel, 80, ''),
      createdAtLabel: new Date(nowMs).toLocaleString('pt-BR'),
      createdAtMs: nowMs,
    };

    const existing = readAnalytics();
    writeAnalytics([record, ...existing]);
    res.status(201).json({ ok: true });
  });

  app.get('/api/admin/analytics', requireAdmin, (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ events: readAnalytics() });
  });

  app.delete('/api/admin/analytics', requireAdmin, (_req: Request, res: Response) => {
    writeAnalytics([]);
    res.json({ ok: true });
  });

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envManaged = (process.env.ADMIN_PASSCODE || '').trim().length > 0;
    const configured = envManaged || readStoredAuth() !== null;
    res.json({ configured, envManaged });
  });

  app.post('/api/admin/setup', express.json({ limit: '16kb' }), (req: Request, res: Response) => {
    if (isLoginRateLimited(req)) {
      res.status(429).json({ error: 'Muitas tentativas seguidas. Aguarde alguns minutos.' });
      return;
    }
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
    clearLoginFailures(req);
    const token = signSessionToken();
    res.json({ token });
  });

  app.post('/api/admin/login', express.json({ limit: '16kb' }), (req: Request, res: Response) => {
    if (isLoginRateLimited(req)) {
      res.status(429).json({ error: 'Muitas tentativas incorretas. Aguarde alguns minutos e tente novamente.' });
      return;
    }
    const envManaged = (process.env.ADMIN_PASSCODE || '').trim().length > 0;
    if (!envManaged && readStoredAuth() === null) {
      res.status(400).json({ error: 'Senha de administrador ainda não configurada no servidor.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password || !verifyPassword(password)) {
      recordLoginFailure(req);
      res.status(401).json({ error: 'Senha incorreta.' });
      return;
    }
    clearLoginFailures(req);
    const token = signSessionToken();
    res.json({ token });
  });

  app.post('/api/admin/change-password', requireAdmin, express.json({ limit: '16kb' }), (req: Request, res: Response) => {
    const envManaged = (process.env.ADMIN_PASSCODE || '').trim().length > 0;
    if (envManaged) {
      res.status(409).json({
        error: 'A senha está definida pela variável de ambiente ADMIN_PASSCODE nas configurações do servidor.',
      });
      return;
    }
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({ error: 'A nova senha deve ter entre 4 e 128 caracteres.' });
      return;
    }
    saveStoredAuth(newPassword);
    res.json({ ok: true });
  });

  app.put('/api/admin/config', requireAdmin, express.json({ limit: '512kb' }), (req: Request, res: Response) => {
    const body = req.body as Partial<PortfolioConfig>;
    const current = readPortfolio();

    const sanitizedProjects: ProjectItem[] = Array.isArray(body.projects)
      ? body.projects.slice(0, 100).map((item, index) => {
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
    '/api/admin/upload-video/init',
    requireAdmin,
    express.json({ limit: '16kb' }),
    (req: Request, res: Response) => {
      pruneExpiredUploadSessions();
      const totalSize = Number(req.body?.totalSize);
      const totalChunks = Number(req.body?.totalChunks);
      const ext = resolveVideoExtension(req.body?.mimeType, req.body?.fileName);

      if (!ext) {
        res.status(400).json({ error: 'Formato de vídeo não suportado. Envie MP4, WebM ou MOV.' });
        return;
      }
      if (!Number.isFinite(totalSize) || totalSize <= 0 || totalSize > MAX_VIDEO_BYTES) {
        res.status(400).json({ error: 'O vídeo deve ter entre 1 KB e 80 MB.' });
        return;
      }
      if (!Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > 40) {
        res.status(400).json({ error: 'Quantidade de partes inválida para envio do vídeo.' });
        return;
      }

      const uploadId = crypto.randomBytes(12).toString('hex');
      const tempPath = path.resolve(UPLOADS_DIR, `tmp-${uploadId}.part`);
      if (!tempPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Caminho de upload inválido.' });
        return;
      }

      fs.writeFileSync(tempPath, Buffer.alloc(0));
      chunkUploadSessions.set(uploadId, {
        tempPath,
        ext,
        totalChunks,
        receivedChunks: 0,
        totalBytes: 0,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });

      res.json({ uploadId });
    }
  );

  app.post(
    '/api/admin/upload-video/chunk/:uploadId/:index',
    requireAdmin,
    express.raw({
      type: () => true,
      limit: '12mb',
    }),
    (req: Request, res: Response) => {
      const { uploadId, index } = req.params;
      if (!/^[a-f0-9]{24}$/.test(uploadId)) {
        res.status(400).json({ error: 'Identificador de envio inválido.' });
        return;
      }
      const session = chunkUploadSessions.get(uploadId);
      if (!session) {
        res.status(404).json({ error: 'Sessão de envio expirada. Tente enviar novamente.' });
        return;
      }

      const chunkIdx = Number(index);
      if (!Number.isInteger(chunkIdx) || chunkIdx !== session.receivedChunks || chunkIdx >= session.totalChunks) {
        res.status(400).json({ error: 'Parte do vídeo fora de ordem.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Parte do vídeo vazia.' });
        return;
      }
      if (session.totalBytes + req.body.length > MAX_VIDEO_BYTES) {
        chunkUploadSessions.delete(uploadId);
        try {
          fs.unlinkSync(session.tempPath);
        } catch {
          // ignore
        }
        res.status(413).json({ error: 'O vídeo ultrapassa o limite máximo de 80 MB.' });
        return;
      }

      fs.appendFileSync(session.tempPath, req.body);
      session.receivedChunks += 1;
      session.totalBytes += req.body.length;
      session.expiresAt = Date.now() + 10 * 60 * 1000;

      res.json({ receivedIndex: chunkIdx });
    }
  );

  app.post('/api/admin/upload-video/complete/:uploadId', requireAdmin, (req: Request, res: Response) => {
    const { uploadId } = req.params;
    if (!/^[a-f0-9]{24}$/.test(uploadId)) {
      res.status(400).json({ error: 'Identificador de envio inválido.' });
      return;
    }
    const session = chunkUploadSessions.get(uploadId);
    if (!session) {
      res.status(404).json({ error: 'Sessão de envio expirada. Tente enviar novamente.' });
      return;
    }
    if (session.receivedChunks !== session.totalChunks || session.totalBytes === 0) {
      res.status(400).json({ error: 'O envio do vídeo ficou incompleto.' });
      return;
    }

    const fileName = `apresentacao-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${session.ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, fileName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Caminho de arquivo inválido.' });
      return;
    }

    const tempMovPath = `${targetPath}.faststart${session.ext}`;
    if (session.ext === '.mp4' || session.ext === '.mov' || session.ext === '.m4v') {
      try {
        execFileSync(
          'ffmpeg',
          ['-y', '-i', session.tempPath, '-c', 'copy', '-movflags', '+faststart', tempMovPath],
          { timeout: 25000, stdio: 'ignore' }
        );
        if (fs.existsSync(tempMovPath) && fs.statSync(tempMovPath).size > 0) {
          fs.renameSync(tempMovPath, targetPath);
          try {
            fs.unlinkSync(session.tempPath);
          } catch {
            // ignore
          }
        } else {
          fs.renameSync(session.tempPath, targetPath);
        }
      } catch {
        try {
          if (fs.existsSync(tempMovPath)) fs.unlinkSync(tempMovPath);
        } catch {
          // ignore
        }
        fs.renameSync(session.tempPath, targetPath);
      }
    } else {
      fs.renameSync(session.tempPath, targetPath);
    }
    chunkUploadSessions.delete(uploadId);

    const publicUrl = `/uploads/${fileName}`;
    const current = readPortfolio();
    const updatedConfig: PortfolioConfig = {
      ...current,
      videoUrl: publicUrl,
      mirrorVideoOnSides: true,
    };
    writePortfolio(updatedConfig);
    cleanupOldUploadedVideo(targetPath);

    res.json({ url: publicUrl, config: updatedConfig });
  });

  app.post(
    '/api/admin/upload-video',
    requireAdmin,
    express.raw({
      type: () => true,
      limit: '30mb',
    }),
    (req: Request, res: Response) => {
      const ext = resolveVideoExtension(req.headers['content-type'], req.headers['x-file-name']);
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

      const publicUrl = `/uploads/${fileName}`;
      const current = readPortfolio();
      const updatedConfig: PortfolioConfig = {
        ...current,
        videoUrl: publicUrl,
        mirrorVideoOnSides: true,
      };
      writePortfolio(updatedConfig);
      cleanupOldUploadedVideo(targetPath);

      res.json({ url: publicUrl, config: updatedConfig });
    }
  );

  registerFacebookAgentRoutes(app, {
    dataDir: DATA_DIR,
    sessionSecret: SESSION_SECRET,
    readPortfolio,
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    const type =
      typeof err === 'object' && err !== null && 'type' in err
        ? String((err as { type?: unknown }).type)
        : '';
    if (status === 413 || type === 'entity.too.large') {
      res.status(413).json({ error: 'Arquivo muito grande para envio direto. Limite máximo de 80 MB.' });
      return;
    }
    res.status(status).json({ error: 'Erro interno ao processar requisição no servidor.' });
  });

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
