import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import type {
  FbAgentPublicConfig,
  FbAutoReplyLog,
  FbPostKind,
  FbRecurrence,
  FbScheduledPost,
  PortfolioConfig,
} from '../src/types.ts';

interface FbAgentStoredConfig {
  pageId: string;
  pageName: string;
  pageAccessToken: string;
  appSecret: string;
  verifyToken: string;
  showcaseUrl: string;
  gamesHighlightText: string;
  whatsappUrl: string;
  autoReplyComments: boolean;
  autoReplyMessenger: boolean;
  commentKeywords: string;
  useAiForReplies: boolean;
  fallbackReplyTemplate: string;
}

interface FbAgentStore {
  config: FbAgentStoredConfig;
  posts: FbScheduledPost[];
  logs: FbAutoReplyLog[];
}

interface FbStoredAuth {
  salt: string;
  hash: string;
  updatedAt: string;
}

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const LOGIN_RATE_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;

function getAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed) && !trimmed.includes(':')) {
      try {
        return new URL(`https://${trimmed}`).toString();
      } catch {
        return '';
      }
    }
    return '';
  }
}

function sanitizeShort(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

function addIntervalToIso(iso: string, recurrence: FbRecurrence): string {
  const baseMs = Date.parse(iso);
  const start = Number.isFinite(baseMs) ? baseMs : Date.now();
  const days =
    recurrence === 'daily' ? 1 : recurrence === 'every_3_days' ? 3 : recurrence === 'weekly' ? 7 : 0;
  return new Date(start + days * 24 * 60 * 60 * 1000).toISOString();
}

export function registerFacebookAgentRoutes(
  app: express.Express,
  options: {
    dataDir: string;
    sessionSecret: string;
    readPortfolio: () => PortfolioConfig;
  }
): { stopScheduler: () => void } {
  const AGENT_FILE = path.join(options.dataDir, 'fb-agent.json');
  const AGENT_AUTH_FILE = path.join(options.dataDir, 'fb-agent-auth.json');
  const loginFailuresByIp = new Map<string, { count: number; resetAt: number }>();
  let schedulerRunning = false;

  const getDefaultAppUrl = () => {
    const envUrl = sanitizeHttpUrl(process.env.APP_URL || '');
    return envUrl || 'https://projetos-b9b0d.web.app/';
  };

  const getDefaultWhatsappUrl = () => {
    const portfolio = options.readPortfolio();
    const digits = (portfolio.whatsappNumber || '5596981153517').replace(/\D/g, '');
    const msg = encodeURIComponent(
      'Olá! Vim pela Página do Facebook e quero conhecer seus projetos e apps!'
    );
    return `https://wa.me/${digits}?text=${msg}`;
  };

  const defaultStore = (): FbAgentStore => ({
    config: {
      pageId: '',
      pageName: 'Projetos Raimundo Netto',
      pageAccessToken: '',
      appSecret: '',
      verifyToken: crypto.randomBytes(12).toString('hex'),
      showcaseUrl: getDefaultAppUrl(),
      gamesHighlightText: 'Conheça também nosso App de Jogos interativo na aba oficial!',
      whatsappUrl: getDefaultWhatsappUrl(),
      autoReplyComments: true,
      autoReplyMessenger: true,
      commentKeywords: 'link, quero, preço, valor, site, jogo, game, whatsapp, como funciona',
      useAiForReplies: true,
      fallbackReplyTemplate:
        'Olá! Obrigado pelo contato. Acesse nossa vitrine oficial com projetos e App de Jogos aqui: {{VITRINE}} — ou fale direto no WhatsApp: {{WHATSAPP}}',
    },
    posts: [],
    logs: [],
  });

  const readStore = (): FbAgentStore => {
    try {
      if (!fs.existsSync(AGENT_FILE)) {
        const init = defaultStore();
        fs.writeFileSync(AGENT_FILE, JSON.stringify(init, null, 2), 'utf8');
        return init;
      }
      const raw = fs.readFileSync(AGENT_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<FbAgentStore>;
      const def = defaultStore();
      return {
        config: {
          ...def.config,
          ...(parsed.config || {}),
        },
        posts: Array.isArray(parsed.posts) ? parsed.posts : [],
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      };
    } catch {
      return defaultStore();
    }
  };

  const writeStore = (store: FbAgentStore): void => {
    const trimmed: FbAgentStore = {
      config: store.config,
      posts: store.posts.slice(0, 120),
      logs: store.logs.slice(0, 100),
    };
    fs.writeFileSync(AGENT_FILE, JSON.stringify(trimmed, null, 2), 'utf8');
  };

  const toPublicConfig = (cfg: FbAgentStoredConfig): FbAgentPublicConfig => ({
    pageId: cfg.pageId,
    pageName: cfg.pageName,
    showcaseUrl: cfg.showcaseUrl || getDefaultAppUrl(),
    gamesHighlightText: cfg.gamesHighlightText,
    whatsappUrl: cfg.whatsappUrl || getDefaultWhatsappUrl(),
    autoReplyComments: cfg.autoReplyComments,
    autoReplyMessenger: cfg.autoReplyMessenger,
    commentKeywords: cfg.commentKeywords,
    useAiForReplies: cfg.useAiForReplies,
    fallbackReplyTemplate: cfg.fallbackReplyTemplate,
    hasPageToken: cfg.pageAccessToken.trim().length > 0,
    hasAppSecret: cfg.appSecret.trim().length > 0,
    hasVerifyToken: cfg.verifyToken.trim().length > 0,
    geminiConfigured: (process.env.GEMINI_API_KEY || '').trim().length > 0,
  });

  const getWebhookUrl = (req?: Request): string => {
    const appUrl = sanitizeHttpUrl(process.env.APP_URL || '');
    if (appUrl) {
      return `${appUrl.replace(/\/$/, '')}/api/fb-agent/webhook`;
    }
    if (req) {
      const host = req.get('x-forwarded-host') || req.get('host');
      const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
      if (host) {
        return `${proto}://${host}/api/fb-agent/webhook`;
      }
    }
    return '/api/fb-agent/webhook';
  };

  const readStoredAuth = (): FbStoredAuth | null => {
    try {
      if (!fs.existsSync(AGENT_AUTH_FILE)) return null;
      const raw = fs.readFileSync(AGENT_AUTH_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<FbStoredAuth>;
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
  };

  const saveStoredAuth = (password: string): void => {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    const payload: FbStoredAuth = {
      salt,
      hash: derived,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(AGENT_AUTH_FILE, JSON.stringify(payload, null, 2), 'utf8');
  };

  const verifyPassword = (password: string): boolean => {
    const envPasscode = (process.env.FB_AGENT_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      const a = crypto.createHash('sha256').update(password).digest();
      const b = crypto.createHash('sha256').update(envPasscode).digest();
      return crypto.timingSafeEqual(a, b);
    }
    const stored = readStoredAuth();
    if (!stored) return false;
    const derived = crypto.scryptSync(password, stored.salt, 64);
    const expected = Buffer.from(stored.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  };

  const getClientIp = (req: Request): string =>
    (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);

  const isRateLimited = (req: Request): boolean => {
    const entry = loginFailuresByIp.get(getClientIp(req));
    if (!entry) return false;
    if (entry.resetAt <= Date.now()) {
      loginFailuresByIp.delete(getClientIp(req));
      return false;
    }
    return entry.count >= LOGIN_MAX_FAILURES;
  };

  const recordFailure = (req: Request): void => {
    const key = getClientIp(req);
    const now = Date.now();
    const entry = loginFailuresByIp.get(key);
    if (!entry || entry.resetAt <= now) {
      loginFailuresByIp.set(key, { count: 1, resetAt: now + LOGIN_RATE_WINDOW_MS });
    } else {
      entry.count += 1;
    }
  };

  const clearFailures = (req: Request): void => {
    loginFailuresByIp.delete(getClientIp(req));
  };

  const signToken = (): string => {
    const now = Date.now();
    const payload = Buffer.from(
      JSON.stringify({
        role: 'fb_agent',
        iat: now,
        exp: now + TOKEN_TTL_MS,
        nonce: crypto.randomBytes(8).toString('hex'),
      })
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', options.sessionSecret)
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  };

  const verifyToken = (token: string): boolean => {
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', options.sessionSecret)
      .update(payload)
      .digest('base64url');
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
      if (decoded.role !== 'fb_agent' || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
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
  };

  const requireFbAgent = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Senha exclusiva necessária para acessar o Agente Facebook.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!verifyToken(token)) {
      res.status(401).json({ error: 'Sessão expirada. Digite sua senha novamente.' });
      return;
    }
    next();
  };

  const buildAgentContext = (cfg: FbAgentStoredConfig) => {
    const portfolio = options.readPortfolio();
    const visibleProjects = (portfolio.projects || []).filter((p) => p.visible);
    const games = visibleProjects
      .filter((p) => /jogo|game|bet|cassino|aposta|slot|roleta/i.test(`${p.category} ${p.title}`))
      .slice(0, 6)
      .map((p) => `${p.title} (${p.category}): ${p.description}`)
      .join('; ');
    const platforms = visibleProjects
      .slice(0, 8)
      .map((p) => `${p.title} (${p.category})`)
      .join(', ');

    return {
      showcaseUrl: cfg.showcaseUrl || getDefaultAppUrl(),
      whatsappUrl: cfg.whatsappUrl || getDefaultWhatsappUrl(),
      gamesSummary: games || cfg.gamesHighlightText,
      platformsSummary: platforms || 'Sistemas Web, IA e Plataformas Sob Medida',
      pageName: cfg.pageName || portfolio.topDescription || 'Raimundo Netto',
    };
  };

  const generateReplyText = async (
    channel: 'comment' | 'messenger',
    incomingText: string,
    senderName: string,
    cfg: FbAgentStoredConfig
  ): Promise<string> => {
    const ctx = buildAgentContext(cfg);
    const applyTemplate = () =>
      (
        cfg.fallbackReplyTemplate ||
        'Olá! Obrigado pelo contato. Veja nossos projetos e o App de Jogos em {{VITRINE}} ou fale no WhatsApp: {{WHATSAPP}}'
      )
        .replace(/\{\{VITRINE\}\}/g, ctx.showcaseUrl)
        .replace(/\{\{WHATSAPP\}\}/g, ctx.whatsappUrl);

    if (!cfg.useAiForReplies) {
      return applyTemplate();
    }

    const ai = getAiClient();
    if (!ai) {
      return applyTemplate();
    }

    const systemInstruction = [
      `Você é o agente oficial de atendimento orgânico da Página "${ctx.pageName}" no Facebook.`,
      `Responda em português do Brasil, de forma educada, objetiva, amigável e humana (máximo 280 caracteres para comentário ou 450 caracteres para Messenger/Direct).`,
      `Sempre que o usuário demonstrar interesse ou perguntar sobre projetos, apps, jogos ou orçamento, inclua diretamente o link da Vitrine (${ctx.showcaseUrl}) e/ou o link do WhatsApp (${ctx.whatsappUrl}).`,
      `Projetos disponíveis: ${ctx.platformsSummary}.`,
      `Destaques de App de Jogos: ${ctx.gamesSummary}.`,
      `Nunca invente preços fixos nem peça dados bancários ou senhas no chat.`,
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Canal: ${channel === 'comment' ? 'Comentário público em vídeo/post' : 'Mensagem privada no Messenger/Direct'}\nPessoa: ${senderName}\nMensagem recebida: "${incomingText.slice(0, 500)}"\nEscreva apenas a resposta pronta para enviar.`,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      const text = interaction.output_text?.trim();
      return text && text.length >= 4 ? text : applyTemplate();
    } catch {
      return applyTemplate();
    }
  };

  const publishToMetaGraph = async (
    post: FbScheduledPost,
    cfg: FbAgentStoredConfig
  ): Promise<{ ok: boolean; metaPostId?: string; error?: string }> => {
    const pageId = cfg.pageId.trim();
    const token = cfg.pageAccessToken.trim();
    if (!pageId || !token) {
      return {
        ok: false,
        error: 'Configure o ID da Página e o Page Access Token do Facebook na aba Conexão Meta.',
      };
    }

    const fullCaption = post.caption.trim();
    if (!fullCaption) {
      return { ok: false, error: 'A legenda da publicação está vazia.' };
    }

    try {
      let createdId = '';
      if (post.kind === 'reel' && post.videoUrl.trim()) {
        const params = new URLSearchParams({
          file_url: post.videoUrl.trim(),
          description: fullCaption,
          access_token: token,
        });
        const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/videos`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: params.toString(),
        });
        const data = (await resp.json()) as { id?: string; error?: { message?: string } };
        if (!resp.ok || !data.id) {
          return {
            ok: false,
            error: data.error?.message || `Erro HTTP ${resp.status} ao publicar vídeo/Reel na Meta.`,
          };
        }
        createdId = data.id;
      } else {
        const ctx = buildAgentContext(cfg);
        const ctaLink =
          post.ctaTarget === 'whatsapp' ? ctx.whatsappUrl : ctx.showcaseUrl;
        const params = new URLSearchParams({
          message: fullCaption,
          link: ctaLink,
          access_token: token,
        });
        const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/feed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: params.toString(),
        });
        const data = (await resp.json()) as { id?: string; error?: { message?: string } };
        if (!resp.ok || !data.id) {
          return {
            ok: false,
            error: data.error?.message || `Erro HTTP ${resp.status} ao publicar post na Meta.`,
          };
        }
        createdId = data.id;
      }

      if (createdId && post.firstComment.trim()) {
        const cParams = new URLSearchParams({
          message: post.firstComment.trim(),
          access_token: token,
        });
        await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(createdId)}/comments`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: cParams.toString(),
          }
        ).catch(() => {
          // Non-fatal if first comment fails
        });
      }

      return { ok: true, metaPostId: createdId };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Falha de rede ao conectar à API da Meta.',
      };
    }
  };

  const runSchedulerTick = async () => {
    if (schedulerRunning) return;
    schedulerRunning = true;
    try {
      const store = readStore();
      if (!store.config.pageId.trim() || !store.config.pageAccessToken.trim()) {
        return;
      }
      const now = Date.now();
      let changed = false;
      const newRecurringPosts: FbScheduledPost[] = [];

      for (let i = 0; i < store.posts.length; i++) {
        const p = store.posts[i];
        if (p.status !== 'scheduled') continue;
        const dueMs = Date.parse(p.scheduledAtIso);
        if (!Number.isFinite(dueMs) || dueMs > now) continue;

        const result = await publishToMetaGraph(p, store.config);
        changed = true;
        if (result.ok) {
          store.posts[i] = {
            ...p,
            status: 'published',
            metaPostId: result.metaPostId,
            publishedAtIso: new Date().toISOString(),
            lastError: undefined,
          };
          if (p.recurrence !== 'once') {
            newRecurringPosts.push({
              ...p,
              id: `fbp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              scheduledAtIso: addIntervalToIso(p.scheduledAtIso, p.recurrence),
              status: 'scheduled',
              metaPostId: undefined,
              lastError: undefined,
              publishedAtIso: undefined,
              createdAtIso: new Date().toISOString(),
            });
          }
        } else {
          store.posts[i] = {
            ...p,
            status: 'failed',
            lastError: result.error,
          };
        }
      }

      if (changed) {
        store.posts = [...newRecurringPosts, ...store.posts];
        writeStore(store);
      }
    } finally {
      schedulerRunning = false;
    }
  };

  const schedulerInterval = setInterval(() => {
    void runSchedulerTick();
  }, 60 * 1000);

  // --- Auth Endpoints ---
  app.get('/api/fb-agent/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const envManaged = (process.env.FB_AGENT_PASSCODE || '').trim().length > 0;
    const configured = envManaged || readStoredAuth() !== null;
    res.json({ configured, envManaged });
  });

  app.post('/api/fb-agent/setup', express.json({ limit: '16kb' }), (req: Request, res: Response) => {
    if (isRateLimited(req)) {
      res.status(429).json({ error: 'Muitas tentativas seguidas. Aguarde alguns minutos.' });
      return;
    }
    const envManaged = (process.env.FB_AGENT_PASSCODE || '').trim().length > 0;
    if (envManaged || readStoredAuth() !== null) {
      res.status(409).json({ error: 'A senha exclusiva do Agente Facebook já foi definida.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve ter entre 4 e 128 caracteres.' });
      return;
    }
    saveStoredAuth(password);
    clearFailures(req);
    res.json({ token: signToken() });
  });

  app.post('/api/fb-agent/login', express.json({ limit: '16kb' }), (req: Request, res: Response) => {
    if (isRateLimited(req)) {
      res.status(429).json({ error: 'Muitas tentativas incorretas. Aguarde alguns minutos.' });
      return;
    }
    const envManaged = (process.env.FB_AGENT_PASSCODE || '').trim().length > 0;
    if (!envManaged && readStoredAuth() === null) {
      res.status(400).json({ error: 'Defina sua senha exclusiva primeiro.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password || !verifyPassword(password)) {
      recordFailure(req);
      res.status(401).json({ error: 'Senha incorreta.' });
      return;
    }
    clearFailures(req);
    res.json({ token: signToken() });
  });

  app.post(
    '/api/fb-agent/change-password',
    requireFbAgent,
    express.json({ limit: '16kb' }),
    (req: Request, res: Response) => {
      const envManaged = (process.env.FB_AGENT_PASSCODE || '').trim().length > 0;
      if (envManaged) {
        res.status(409).json({
          error: 'A senha está protegida pela variável FB_AGENT_PASSCODE no painel de segredos.',
        });
        return;
      }
      const nextPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
      if (nextPassword.length < 4 || nextPassword.length > 128) {
        res.status(400).json({ error: 'A nova senha deve ter entre 4 e 128 caracteres.' });
        return;
      }
      saveStoredAuth(nextPassword);
      res.json({ ok: true, token: signToken() });
    }
  );

  // --- Agent State & Config Endpoints (Protected) ---
  app.get('/api/fb-agent/state', requireFbAgent, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const store = readStore();
    res.json({
      config: toPublicConfig(store.config),
      posts: store.posts,
      logs: store.logs,
      webhookUrl: getWebhookUrl(req),
    });
  });

  app.put(
    '/api/fb-agent/config',
    requireFbAgent,
    express.json({ limit: '64kb' }),
    (req: Request, res: Response) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const store = readStore();
      const prev = store.config;

      const newToken = sanitizeShort(body.pageAccessToken, 600);
      const newSecret = sanitizeShort(body.appSecret, 200);
      const newVerify = sanitizeShort(body.verifyToken, 120);

      store.config = {
        pageId: sanitizeShort(body.pageId, 64, prev.pageId),
        pageName: sanitizeShort(body.pageName, 80, prev.pageName) || prev.pageName,
        pageAccessToken: newToken ? newToken : prev.pageAccessToken,
        appSecret: newSecret ? newSecret : prev.appSecret,
        verifyToken: newVerify ? newVerify : prev.verifyToken,
        showcaseUrl: sanitizeHttpUrl(body.showcaseUrl) || prev.showcaseUrl,
        gamesHighlightText: sanitizeShort(
          body.gamesHighlightText,
          240,
          prev.gamesHighlightText
        ),
        whatsappUrl: sanitizeHttpUrl(body.whatsappUrl) || prev.whatsappUrl,
        autoReplyComments:
          typeof body.autoReplyComments === 'boolean'
            ? body.autoReplyComments
            : prev.autoReplyComments,
        autoReplyMessenger:
          typeof body.autoReplyMessenger === 'boolean'
            ? body.autoReplyMessenger
            : prev.autoReplyMessenger,
        commentKeywords: sanitizeShort(body.commentKeywords, 300, prev.commentKeywords),
        useAiForReplies:
          typeof body.useAiForReplies === 'boolean'
            ? body.useAiForReplies
            : prev.useAiForReplies,
        fallbackReplyTemplate: sanitizeShort(
          body.fallbackReplyTemplate,
          500,
          prev.fallbackReplyTemplate
        ),
      };

      writeStore(store);
      res.json({
        config: toPublicConfig(store.config),
        webhookUrl: getWebhookUrl(req),
      });
    }
  );

  // --- Gemini AI Post & Reel Generator ---
  app.post(
    '/api/fb-agent/generate-post',
    requireFbAgent,
    express.json({ limit: '32kb' }),
    async (req: Request, res: Response) => {
      const kind: FbPostKind = req.body?.kind === 'reel' ? 'reel' : 'post';
      const ctaTarget: 'vitrine' | 'games' | 'whatsapp' =
        req.body?.ctaTarget === 'games'
          ? 'games'
          : req.body?.ctaTarget === 'whatsapp'
          ? 'whatsapp'
          : 'vitrine';
      const topic = sanitizeShort(
        req.body?.topic,
        240,
        ctaTarget === 'games'
          ? 'Novo App de Jogos e plataforma interativa na vitrine'
          : 'Sistemas web, automações com IA e plataformas sob medida'
      );

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Chave GEMINI_API_KEY não configurada no servidor. Verifique Settings > Secrets.',
        });
        return;
      }

      const store = readStore();
      const ctx = buildAgentContext(store.config);
      const targetUrl = ctaTarget === 'whatsapp' ? ctx.whatsappUrl : ctx.showcaseUrl;

      const systemInstruction = [
        `Você é especialista em tráfego orgânico para Página do Facebook e Reels no Brasil.`,
        `Crie copy natural, persuasiva e segura contra spam (sem promessas enganosas ou termos banidos pela Meta).`,
        `Vitrine oficial: ${ctx.showcaseUrl}`,
        `WhatsApp direto: ${ctx.whatsappUrl}`,
        `Projetos disponíveis: ${ctx.platformsSummary}`,
        `App de Jogos destaque: ${ctx.gamesSummary}`,
      ].join('\n');

      const prompt = [
        `Crie uma publicação orgânica no formato: ${kind === 'reel' ? 'Facebook Reels (vídeo curto)' : 'Post no Feed da Página'}.`,
        `Foco / Tema: ${topic}.`,
        `Chamada principal (CTA): direcionar para ${ctaTarget === 'games' ? 'o App de Jogos dentro da vitrine' : ctaTarget === 'whatsapp' ? 'atendimento direto no WhatsApp' : 'a Vitrine de Projetos completa'}.`,
        `Gere:`,
        `1) caption: legenda envolvente em português com 1 gancho forte, 2-3 benefícios diretos, chamada para comentar "EU QUERO" ou acessar o link no primeiro comentário e 3-4 hashtags.`,
        `2) reelScript: ${kind === 'reel' ? 'roteiro falado curto de 20 segundos (Gancho 3s, Demonstração 12s, Chamada final 5s)' : 'ideia curta de imagem/chamada visual para o post'}.`,
        `3) firstComment: primeiro comentário pronto já contendo o link direto (${targetUrl}) e convite para o WhatsApp (${ctx.whatsappUrl}).`,
      ].join('\n');

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: prompt,
          system_instruction: systemInstruction,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                caption: { type: 'string' },
                reelScript: { type: 'string' },
                firstComment: { type: 'string' },
              },
              required: ['caption', 'reelScript', 'firstComment'],
            },
          },
        });
        const rawJson = interaction.output_text?.trim() || '{}';
        const parsed = JSON.parse(rawJson) as {
          caption?: string;
          reelScript?: string;
          firstComment?: string;
        };
        res.json({
          caption: sanitizeShort(parsed.caption, 2000, ''),
          reelScript: sanitizeShort(parsed.reelScript, 1500, ''),
          firstComment: sanitizeShort(parsed.firstComment, 800, ''),
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Erro ao gerar conteúdo com Gemini.';
        res.status(502).json({ error: `Falha ao gerar com IA: ${message}` });
      }
    }
  );

  // --- Schedule / Queue / Publish Endpoints ---
  app.post(
    '/api/fb-agent/posts',
    requireFbAgent,
    express.json({ limit: '32kb' }),
    async (req: Request, res: Response) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const kind: FbPostKind = body.kind === 'reel' ? 'reel' : 'post';
      const ctaTarget: 'vitrine' | 'games' | 'whatsapp' =
        body.ctaTarget === 'games'
          ? 'games'
          : body.ctaTarget === 'whatsapp'
          ? 'whatsapp'
          : 'vitrine';
      const recurrence: FbRecurrence =
        body.recurrence === 'daily' ||
        body.recurrence === 'every_3_days' ||
        body.recurrence === 'weekly'
          ? body.recurrence
          : 'once';
      const caption = sanitizeShort(body.caption, 2000);
      if (!caption) {
        res.status(400).json({ error: 'Escreva ou gere a legenda antes de salvar.' });
        return;
      }

      const publishNow = Boolean(body.publishNow);
      const rawScheduled = typeof body.scheduledAtIso === 'string' ? body.scheduledAtIso : '';
      const scheduledMs = Date.parse(rawScheduled);
      const scheduledAtIso = Number.isFinite(scheduledMs)
        ? new Date(scheduledMs).toISOString()
        : new Date(Date.now() + 60 * 60 * 1000).toISOString();

      const item: FbScheduledPost = {
        id: `fbp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        kind,
        topic: sanitizeShort(body.topic, 160, 'Divulgação Vitrine & Jogos'),
        caption,
        reelScript: sanitizeShort(body.reelScript, 1500),
        firstComment: sanitizeShort(body.firstComment, 800),
        videoUrl: sanitizeHttpUrl(body.videoUrl),
        ctaTarget,
        recurrence,
        scheduledAtIso,
        status: publishNow ? 'scheduled' : 'scheduled',
        createdAtIso: new Date().toISOString(),
      };

      const store = readStore();
      if (publishNow) {
        const result = await publishToMetaGraph(item, store.config);
        if (result.ok) {
          item.status = 'published';
          item.metaPostId = result.metaPostId;
          item.publishedAtIso = new Date().toISOString();
          if (item.recurrence !== 'once') {
            store.posts.unshift({
              ...item,
              id: `fbp-${Date.now() + 1}-${crypto.randomBytes(3).toString('hex')}`,
              scheduledAtIso: addIntervalToIso(new Date().toISOString(), item.recurrence),
              status: 'scheduled',
              metaPostId: undefined,
              publishedAtIso: undefined,
            });
          }
        } else {
          item.status = 'failed';
          item.lastError = result.error;
        }
      }

      store.posts.unshift(item);
      writeStore(store);
      res.status(201).json({ post: item, posts: store.posts });
    }
  );

  app.post(
    '/api/fb-agent/posts/:id/publish',
    requireFbAgent,
    async (req: Request, res: Response) => {
      const id = sanitizeShort(req.params.id, 64);
      const store = readStore();
      const idx = store.posts.findIndex((p) => p.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Publicação não encontrada na fila.' });
        return;
      }
      const target = store.posts[idx];
      const result = await publishToMetaGraph(target, store.config);
      if (result.ok) {
        store.posts[idx] = {
          ...target,
          status: 'published',
          metaPostId: result.metaPostId,
          publishedAtIso: new Date().toISOString(),
          lastError: undefined,
        };
        if (target.recurrence !== 'once') {
          store.posts.unshift({
            ...target,
            id: `fbp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            scheduledAtIso: addIntervalToIso(new Date().toISOString(), target.recurrence),
            status: 'scheduled',
            metaPostId: undefined,
            publishedAtIso: undefined,
            lastError: undefined,
            createdAtIso: new Date().toISOString(),
          });
        }
      } else {
        store.posts[idx] = {
          ...target,
          status: 'failed',
          lastError: result.error,
        };
      }
      writeStore(store);
      res.json({ post: store.posts[idx], posts: store.posts });
    }
  );

  app.delete('/api/fb-agent/posts/:id', requireFbAgent, (req: Request, res: Response) => {
    const id = sanitizeShort(req.params.id, 64);
    const store = readStore();
    store.posts = store.posts.filter((p) => p.id !== id);
    writeStore(store);
    res.json({ posts: store.posts });
  });

  // --- Test Auto-Reply Locally ---
  app.post(
    '/api/fb-agent/test-reply',
    requireFbAgent,
    express.json({ limit: '16kb' }),
    async (req: Request, res: Response) => {
      const channel = req.body?.channel === 'messenger' ? 'messenger' : 'comment';
      const incomingText = sanitizeShort(req.body?.message, 400);
      if (!incomingText) {
        res.status(400).json({ error: 'Digite uma mensagem ou comentário para testar.' });
        return;
      }

      const store = readStore();
      const replyText = await generateReplyText(channel, incomingText, 'Visitante Teste', store.config);

      const logEntry: FbAutoReplyLog = {
        id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        channel: 'simulation',
        senderName: `Teste (${channel === 'comment' ? 'Comentário' : 'Messenger'})`,
        incomingText,
        replyText,
        status: 'simulated',
        createdAtIso: new Date().toISOString(),
      };
      store.logs.unshift(logEntry);
      writeStore(store);

      res.json({ replyText, logs: store.logs });
    }
  );

  app.delete('/api/fb-agent/logs', requireFbAgent, (_req: Request, res: Response) => {
    const store = readStore();
    store.logs = [];
    writeStore(store);
    res.json({ ok: true });
  });

  // --- Meta Webhook Endpoint (Public for Facebook / Instagram servers) ---
  app.get('/api/fb-agent/webhook', (req: Request, res: Response) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const store = readStore();
    const expected = store.config.verifyToken.trim();

    if (mode === 'subscribe' && typeof token === 'string' && expected && token === expected) {
      res.status(200).send(typeof challenge === 'string' ? challenge : 'OK');
      return;
    }
    res.status(403).send('Forbidden');
  });

  app.post(
    '/api/fb-agent/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    (req: Request, res: Response) => {
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      const store = readStore();

      // Verify Meta signature if App Secret is configured
      if (store.config.appSecret.trim()) {
        const sigHeader = req.headers['x-hub-signature-256'];
        if (typeof sigHeader !== 'string' || !sigHeader.startsWith('sha256=')) {
          res.status(401).send('Missing signature');
          return;
        }
        const expectedHex = crypto
          .createHmac('sha256', store.config.appSecret.trim())
          .update(rawBody)
          .digest('hex');
        const receivedBuf = Buffer.from(sigHeader.slice(7));
        const expectedBuf = Buffer.from(expectedHex);
        if (
          receivedBuf.length !== expectedBuf.length ||
          !crypto.timingSafeEqual(receivedBuf, expectedBuf)
        ) {
          res.status(401).send('Invalid signature');
          return;
        }
      }

      // Acknowledge Meta immediately (<20s requirement) and process async
      res.status(200).send('EVENT_RECEIVED');

      let payload: {
        object?: string;
        entry?: Array<{
          messaging?: Array<{
            sender?: { id?: string };
            message?: { text?: string; is_echo?: boolean };
          }>;
          changes?: Array<{
            field?: string;
            value?: {
              item?: string;
              verb?: string;
              comment_id?: string;
              message?: string;
              from?: { id?: string; name?: string };
            };
          }>;
        }>;
      };
      try {
        payload = JSON.parse(rawBody.toString('utf8'));
      } catch {
        return;
      }

      if (payload.object !== 'page' && payload.object !== 'instagram') return;

      void (async () => {
        const currentStore = readStore();
        const cfg = currentStore.config;
        const token = cfg.pageAccessToken.trim();

        for (const entry of payload.entry || []) {
          // 1) Messenger / Direct messages
          for (const msgEvent of entry.messaging || []) {
            const senderId = msgEvent.sender?.id;
            const text = msgEvent.message?.text?.trim();
            if (!senderId || !text || msgEvent.message?.is_echo) continue;
            if (!cfg.autoReplyMessenger) continue;

            const replyText = await generateReplyText('messenger', text, 'Cliente Messenger', cfg);
            let status: 'sent' | 'error' = 'error';
            let errorDetail = 'Page Access Token não configurado.';

            if (token) {
              try {
                const resp = await fetch(
                  `https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(token)}`,
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      recipient: { id: senderId },
                      messaging_type: 'RESPONSE',
                      message: { text: replyText },
                    }),
                  }
                );
                if (resp.ok) {
                  status = 'sent';
                  errorDetail = '';
                } else {
                  const errJson = (await resp.json()) as { error?: { message?: string } };
                  errorDetail = errJson.error?.message || `HTTP ${resp.status}`;
                }
              } catch (err) {
                errorDetail = err instanceof Error ? err.message : 'Erro ao enviar no Messenger';
              }
            }

            currentStore.logs.unshift({
              id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              channel: 'messenger',
              senderName: `ID ${senderId.slice(-6)}`,
              incomingText: text.slice(0, 240),
              replyText,
              status,
              ...(errorDetail ? { errorDetail } : {}),
              createdAtIso: new Date().toISOString(),
            });
          }

          // 2) Public comments on videos / Reels / posts
          for (const change of entry.changes || []) {
            if (change.field !== 'feed') continue;
            const val = change.value;
            if (!val || val.item !== 'comment' || val.verb !== 'add') continue;
            if (!val.comment_id || !val.message) continue;
            if (val.from?.id && cfg.pageId && val.from.id === cfg.pageId) continue;
            if (!cfg.autoReplyComments) continue;

            const keywords = cfg.commentKeywords
              .split(',')
              .map((k) => k.trim().toLowerCase())
              .filter(Boolean);
            const normalizedComment = val.message.toLowerCase();
            if (
              keywords.length > 0 &&
              !keywords.some((kw) => normalizedComment.includes(kw))
            ) {
              continue;
            }

            const senderName = val.from?.name || 'Visitante';
            const replyText = await generateReplyText('comment', val.message, senderName, cfg);
            let status: 'sent' | 'error' = 'error';
            let errorDetail = 'Page Access Token não configurado.';

            if (token) {
              try {
                const params = new URLSearchParams({
                  message: replyText,
                  access_token: token,
                });
                const resp = await fetch(
                  `https://graph.facebook.com/v21.0/${encodeURIComponent(val.comment_id)}/comments`,
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: params.toString(),
                  }
                );
                if (resp.ok) {
                  status = 'sent';
                  errorDetail = '';
                } else {
                  const errJson = (await resp.json()) as { error?: { message?: string } };
                  errorDetail = errJson.error?.message || `HTTP ${resp.status}`;
                }
              } catch (err) {
                errorDetail = err instanceof Error ? err.message : 'Erro ao responder comentário';
              }
            }

            currentStore.logs.unshift({
              id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              channel: 'comment',
              senderName,
              incomingText: val.message.slice(0, 240),
              replyText,
              status,
              ...(errorDetail ? { errorDetail } : {}),
              createdAtIso: new Date().toISOString(),
            });
          }
        }

        writeStore(currentStore);
      })();
    }
  );

  return {
    stopScheduler: () => clearInterval(schedulerInterval),
  };
}
