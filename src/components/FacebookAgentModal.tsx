import {
  Bot,
  CalendarClock,
  Check,
  Copy,
  Film,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageSquareText,
  Play,
  Send,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import type {
  FbAgentPublicConfig,
  FbAgentStateResponse,
  FbAutoReplyLog,
  FbPostKind,
  FbRecurrence,
  FbScheduledPost,
  PortfolioConfig,
} from '../types';

interface FacebookAgentModalProps {
  isOpen: boolean;
  portfolioConfig: PortfolioConfig;
  onClose: () => void;
}

type AgentTab = 'publisher' | 'autoreply' | 'connection';

// Token kept strictly in JS memory (never localStorage or sessionStorage)
let inMemoryFbAgentToken = '';

function defaultLocalDatetimeValue(hoursAhead = 1): string {
  const dt = new Date(Date.now() + hoursAhead * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

export const FacebookAgentModal: React.FC<FacebookAgentModalProps> = ({
  isOpen,
  portfolioConfig,
  onClose,
}) => {
  const [token, setToken] = useState<string>(() => inMemoryFbAgentToken);
  const [authStatus, setAuthStatus] = useState<{
    checked: boolean;
    configured: boolean;
    envManaged: boolean;
  }>({ checked: false, configured: true, envManaged: false });
  const [passwordInput, setPasswordInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AgentTab>('publisher');
  const [loadingState, setLoadingState] = useState(false);
  const [stateError, setStateError] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const [agentConfig, setAgentConfig] = useState<FbAgentPublicConfig | null>(null);
  const [posts, setPosts] = useState<FbScheduledPost[]>([]);
  const [logs, setLogs] = useState<FbAutoReplyLog[]>([]);
  const [webhookUrl, setWebhookUrl] = useState('');

  // Publisher composer state
  const [kind, setKind] = useState<FbPostKind>('reel');
  const [ctaTarget, setCtaTarget] = useState<'vitrine' | 'games' | 'whatsapp'>('games');
  const [topic, setTopic] = useState(
    'Mostrando nossa Vitrine de Sistemas e o novo App de Jogos funcionando ao vivo'
  );
  const [caption, setCaption] = useState('');
  const [reelScript, setReelScript] = useState('');
  const [firstComment, setFirstComment] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [recurrence, setRecurrence] = useState<FbRecurrence>('every_3_days');
  const [scheduledLocal, setScheduledLocal] = useState<string>(() =>
    defaultLocalDatetimeValue(2)
  );
  const [generatingAi, setGeneratingAi] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Auto-reply simulator state
  const [testChannel, setTestChannel] = useState<'comment' | 'messenger'>('comment');
  const [testInput, setTestInput] = useState('Quero o link do app de jogos e do WhatsApp!');
  const [testResult, setTestResult] = useState('');
  const [testingReply, setTestingReply] = useState(false);

  // Connection & secrets inputs (write-only for secrets)
  const [pageAccessTokenInput, setPageAccessTokenInput] = useState('');
  const [appSecretInput, setAppSecretInput] = useState('');
  const [verifyTokenInput, setVerifyTokenInput] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const setMemoryToken = useCallback((next: string) => {
    inMemoryFbAgentToken = next;
    setToken(next);
  }, []);

  const flashNotice = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(''), 3500);
  };

  const fetchAgentState = useCallback(
    async (bearer: string) => {
      if (!bearer) return;
      setLoadingState(true);
      setStateError('');
      try {
        const res = await fetch('/api/fb-agent/state', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${bearer}` },
        });
        if (res.status === 401) {
          setMemoryToken('');
          setAuthError('Sessão expirada. Digite sua senha novamente.');
          return;
        }
        const data = (await res.json()) as FbAgentStateResponse & { error?: string };
        if (!res.ok) {
          setStateError(data.error || 'Erro ao carregar dados do Agente Facebook.');
          return;
        }
        setAgentConfig(data.config);
        setPosts(Array.isArray(data.posts) ? data.posts : []);
        setLogs(Array.isArray(data.logs) ? data.logs : []);
        setWebhookUrl(data.webhookUrl || '');
      } catch {
        setStateError('Falha de conexão com o servidor.');
      } finally {
        setLoadingState(false);
      }
    },
    [setMemoryToken]
  );

  useEffect(() => {
    if (!isOpen) return;
    setAuthError('');
    setStateError('');

    fetch('/api/fb-agent/status', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('status');
        const data = (await res.json()) as { configured?: boolean; envManaged?: boolean };
        setAuthStatus({
          checked: true,
          configured: Boolean(data.configured),
          envManaged: Boolean(data.envManaged),
        });
      })
      .catch(() => {
        setAuthStatus({ checked: true, configured: true, envManaged: false });
      });

    if (token) {
      void fetchAgentState(token);
    }
  }, [isOpen, token, fetchAgentState]);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pw = passwordInput.trim();
    if (!pw) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      const endpoint =
        authStatus.checked && !authStatus.configured && !authStatus.envManaged
          ? '/api/fb-agent/setup'
          : '/api/fb-agent/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Senha incorreta.');
        return;
      }
      setPasswordInput('');
      setAuthStatus((prev) => ({ ...prev, configured: true }));
      setMemoryToken(data.token);
      void fetchAgentState(data.token);
    } catch {
      setAuthError('Não foi possível validar a senha no servidor.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLock = () => {
    setMemoryToken('');
    setPasswordInput('');
    setAuthError('');
  };

  const handleCopy = async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleGenerateWithAi = async () => {
    if (!token) return;
    setGeneratingAi(true);
    setStateError('');
    try {
      const res = await fetch('/api/fb-agent/generate-post', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ kind, ctaTarget, topic }),
      });
      const data = (await res.json()) as {
        caption?: string;
        reelScript?: string;
        firstComment?: string;
        error?: string;
      };
      if (!res.ok) {
        setStateError(data.error || 'Não foi possível gerar com IA.');
        return;
      }
      setCaption(data.caption || '');
      setReelScript(data.reelScript || '');
      setFirstComment(data.firstComment || '');
      flashNotice('Conteúdo gerado pela IA! Revise e agende ou publique.');
    } catch {
      setStateError('Erro ao chamar o gerador de IA.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleCreatePost = async (publishNow: boolean) => {
    if (!token || !caption.trim()) {
      setStateError('Escreva ou gere a legenda primeiro.');
      return;
    }
    setSubmittingPost(true);
    setStateError('');
    try {
      const scheduledAtIso = scheduledLocal
        ? new Date(scheduledLocal).toISOString()
        : new Date(Date.now() + 3600 * 1000).toISOString();

      const res = await fetch('/api/fb-agent/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kind,
          ctaTarget,
          topic,
          caption,
          reelScript,
          firstComment,
          videoUrl,
          recurrence,
          scheduledAtIso,
          publishNow,
        }),
      });
      const data = (await res.json()) as {
        post?: FbScheduledPost;
        posts?: FbScheduledPost[];
        error?: string;
      };
      if (!res.ok) {
        setStateError(data.error || 'Erro ao salvar publicação.');
        return;
      }
      if (Array.isArray(data.posts)) {
        setPosts(data.posts);
      }
      if (publishNow && data.post?.status === 'failed') {
        setStateError(
          data.post.lastError ||
            'Salvo na fila, mas faltou conectar o Token da Página Meta para enviar direto.'
        );
      } else {
        flashNotice(
          publishNow
            ? 'Publicado na Página do Facebook!'
            : 'Agendado na fila recorrente com sucesso!'
        );
      }
    } catch {
      setStateError('Falha ao salvar publicação.');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handlePublishExisting = async (id: string) => {
    if (!token) return;
    setPublishingId(id);
    setStateError('');
    try {
      const res = await fetch(`/api/fb-agent/posts/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        post?: FbScheduledPost;
        posts?: FbScheduledPost[];
        error?: string;
      };
      if (Array.isArray(data.posts)) setPosts(data.posts);
      if (!res.ok) {
        setStateError(data.error || 'Erro ao publicar.');
      } else if (data.post?.status === 'failed') {
        setStateError(data.post.lastError || 'Erro ao enviar para a API da Meta.');
      } else {
        flashNotice('Publicado na Página do Facebook!');
      }
    } catch {
      setStateError('Erro de conexão ao publicar.');
    } finally {
      setPublishingId(null);
    }
  };

  const handleDeletePost = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/fb-agent/posts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { posts?: FbScheduledPost[] };
      if (Array.isArray(data.posts)) setPosts(data.posts);
    } catch {
      setStateError('Erro ao remover item da fila.');
    }
  };

  const handleSaveConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!token || !agentConfig) return;
    setSavingConfig(true);
    setStateError('');
    try {
      const res = await fetch('/api/fb-agent/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...agentConfig,
          ...(pageAccessTokenInput.trim()
            ? { pageAccessToken: pageAccessTokenInput.trim() }
            : {}),
          ...(appSecretInput.trim() ? { appSecret: appSecretInput.trim() } : {}),
          ...(verifyTokenInput.trim() ? { verifyToken: verifyTokenInput.trim() } : {}),
        }),
      });
      const data = (await res.json()) as {
        config?: FbAgentPublicConfig;
        webhookUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.config) {
        setStateError(data.error || 'Erro ao salvar configurações.');
        return;
      }
      setAgentConfig(data.config);
      if (data.webhookUrl) setWebhookUrl(data.webhookUrl);
      setPageAccessTokenInput('');
      setAppSecretInput('');
      setVerifyTokenInput('');
      flashNotice('Configurações do Agente Facebook salvas!');
    } catch {
      setStateError('Erro de conexão ao salvar.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestReply = async () => {
    if (!token || !testInput.trim()) return;
    setTestingReply(true);
    setStateError('');
    try {
      const res = await fetch('/api/fb-agent/test-reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ channel: testChannel, message: testInput }),
      });
      const data = (await res.json()) as {
        replyText?: string;
        logs?: FbAutoReplyLog[];
        error?: string;
      };
      if (!res.ok) {
        setStateError(data.error || 'Erro ao testar resposta.');
        return;
      }
      setTestResult(data.replyText || '');
      if (Array.isArray(data.logs)) setLogs(data.logs);
    } catch {
      setStateError('Erro de conexão ao simular resposta.');
    } finally {
      setTestingReply(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || newPasswordInput.trim().length < 4) {
      setStateError('A nova senha deve ter pelo menos 4 caracteres.');
      return;
    }
    setChangingPassword(true);
    setStateError('');
    try {
      const res = await fetch('/api/fb-agent/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newPassword: newPasswordInput.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok) {
        setStateError(data.error || 'Não foi possível alterar a senha.');
        return;
      }
      if (data.token) setMemoryToken(data.token);
      setNewPasswordInput('');
      flashNotice('Senha exclusiva atualizada com sucesso!');
    } catch {
      setStateError('Erro de conexão ao alterar senha.');
    } finally {
      setChangingPassword(false);
    }
  };

  const showcaseVideoAbs = portfolioConfig.videoUrl.startsWith('http')
    ? portfolioConfig.videoUrl
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Agente Orgânico do Facebook"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-200 bg-zinc-50 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-zinc-950">
                Agente Orgânico · Facebook & Reels
              </h2>
              <p className="text-[11px] text-zinc-600">
                Publicação recorrente e atendimento automático protegido por senha
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {token && (
              <button
                type="button"
                onClick={handleLock}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Bloquear</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
              aria-label="Fechar Agente Facebook"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Password Gate */}
        {!authStatus.checked ? (
          <div className="flex flex-1 items-center justify-center p-10 text-xs text-zinc-600">
            Verificando proteção do agente...
          </div>
        ) : !token ? (
          <div className="flex flex-1 items-center justify-center overflow-y-auto p-6 sm:p-10">
            <form
              onSubmit={handleAuthSubmit}
              className="w-full max-w-md rounded-xl border border-zinc-200 bg-zinc-50 p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <Lock className="h-5 w-5 text-sky-600 shrink-0" />
                <h3 className="font-display text-lg font-semibold text-zinc-950">
                  {authStatus.configured || authStatus.envManaged
                    ? 'Área Exclusiva do Proprietário'
                    : 'Defina sua Senha Exclusiva'}
                </h3>
              </div>

              <p className="text-xs leading-relaxed text-zinc-600">
                {authStatus.configured || authStatus.envManaged
                  ? 'Digite sua senha privada para criar posts, programar Reels e configurar as respostas automáticas do Facebook.'
                  : 'Primeiro acesso: digite abaixo a senha que você quer usar para trancar este agente (apenas você terá acesso).'}
              </p>

              <div className="space-y-2.5">
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Digite sua senha"
                  required
                  autoFocus
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-sky-600 focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
                >
                  {authLoading
                    ? 'Verificando...'
                    : authStatus.configured || authStatus.envManaged
                    ? 'Desbloquear Agente Facebook'
                    : 'Salvar Senha e Entrar'}
                </button>
              </div>

              {authError && (
                <p className="text-xs font-medium text-rose-600">{authError}</p>
              )}
            </form>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto border-b border-zinc-200 bg-zinc-50 px-5 py-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('publisher')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'publisher'
                    ? 'bg-sky-600 text-white'
                    : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-950'
                }`}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                <span>Publicação Recorrente ({posts.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('autoreply')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'autoreply'
                    ? 'bg-sky-600 text-white'
                    : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-950'
                }`}
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                <span>Atendimento Automático ({logs.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('connection')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'connection'
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-950'
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Conexão Meta & Senha</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto bg-white p-5 sm:p-6 space-y-6">
              {loadingState && !agentConfig && (
                <p className="text-xs text-zinc-600">Carregando configuração do agente...</p>
              )}

              {stateError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
                  {stateError}
                </div>
              )}

              {feedbackMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{feedbackMsg}</span>
                </div>
              )}

              {/* TAB 1: PUBLICAÇÃO RECORRENTE */}
              {activeTab === 'publisher' && (
                <div className="space-y-6">
                  <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-zinc-950 flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-sky-600" />
                          <span>Criar & Programar Post ou Reel Orgânico</span>
                        </h3>
                        <p className="mt-0.5 text-xs text-zinc-600">
                          A IA cria a legenda, o roteiro do Reel e o primeiro comentário com link direto da sua Vitrine, App de Jogos ou WhatsApp.
                        </p>
                      </div>
                      <span
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                          agentConfig?.hasPageToken && agentConfig?.pageId
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {agentConfig?.hasPageToken && agentConfig?.pageId
                          ? 'Página Meta Conectada'
                          : 'Modo Rascunho (Conecte Meta na 3ª aba)'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700">
                          Formato
                        </label>
                        <select
                          value={kind}
                          onChange={(e) => setKind(e.target.value as FbPostKind)}
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        >
                          <option value="reel">Facebook Reels (Vídeo Curto)</option>
                          <option value="post">Post no Feed da Página</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700">
                          Destino da Chamada (CTA)
                        </label>
                        <select
                          value={ctaTarget}
                          onChange={(e) =>
                            setCtaTarget(e.target.value as 'vitrine' | 'games' | 'whatsapp')
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        >
                          <option value="games">Conhecer App de Jogos</option>
                          <option value="vitrine">Conhecer Vitrine Completa</option>
                          <option value="whatsapp">Chamar direto no WhatsApp</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700">
                          Repetição Automática
                        </label>
                        <select
                          value={recurrence}
                          onChange={(e) => setRecurrence(e.target.value as FbRecurrence)}
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        >
                          <option value="once">Uma única vez</option>
                          <option value="daily">Todo dia (Recorrente)</option>
                          <option value="every_3_days">A cada 3 dias (Recorrente)</option>
                          <option value="weekly">Toda semana (Recorrente)</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="Sobre o que o agente deve falar neste post ou Reel?"
                        className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:border-sky-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleGenerateWithAi}
                        disabled={generatingAi}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 whitespace-nowrap"
                      >
                        {generatingAi ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                        <span>{generatingAi ? 'Gerando...' : 'Gerar com IA'}</span>
                      </button>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-xs font-medium text-zinc-700">
                            Legenda do Post / Reel
                          </label>
                          {caption && (
                            <button
                              type="button"
                              onClick={() => void handleCopy('caption', caption)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 hover:text-sky-900"
                            >
                              {copiedKey === 'caption' ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedKey === 'caption' ? 'Copiado' : 'Copiar'}</span>
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={4}
                          value={caption}
                          onChange={(e) => setCaption(e.target.value)}
                          placeholder="Clique em 'Gerar com IA' acima ou escreva sua chamada..."
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:border-sky-600 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-700">
                            {kind === 'reel'
                              ? 'Roteiro Falado do Reel (15-20s)'
                              : 'Ideia Visual / Arte do Post'}
                          </label>
                          <textarea
                            rows={3}
                            value={reelScript}
                            onChange={(e) => setReelScript(e.target.value)}
                            placeholder="O agente preenche aqui o roteiro para você gravar ou editar..."
                            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:border-sky-600 focus:outline-none"
                          />
                        </div>

                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <label className="text-xs font-medium text-zinc-700">
                              1º Comentário Automático (Link)
                            </label>
                            {firstComment && (
                              <button
                                type="button"
                                onClick={() => void handleCopy('comment', firstComment)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 hover:text-sky-900"
                              >
                                {copiedKey === 'comment' ? (
                                  <Check className="h-3 w-3" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>{copiedKey === 'comment' ? 'Copiado' : 'Copiar'}</span>
                              </button>
                            )}
                          </div>
                          <textarea
                            rows={3}
                            value={firstComment}
                            onChange={(e) => setFirstComment(e.target.value)}
                            placeholder="Link direto da vitrine e do WhatsApp postado no 1º comentário..."
                            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:border-sky-600 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-zinc-700">
                            Data e Hora para Postagem Automática
                          </label>
                          <input
                            type="datetime-local"
                            value={scheduledLocal}
                            onChange={(e) => setScheduledLocal(e.target.value)}
                            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                          />
                        </div>

                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <label className="text-xs font-medium text-zinc-700">
                              URL Pública do Vídeo MP4 (para Reels)
                            </label>
                            {showcaseVideoAbs && (
                              <button
                                type="button"
                                onClick={() => setVideoUrl(showcaseVideoAbs)}
                                className="text-[10px] font-semibold text-sky-700 hover:text-sky-900"
                              >
                                Usar vídeo da vitrine
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={videoUrl}
                            onChange={(e) => setVideoUrl(e.target.value)}
                            placeholder="https://.../meu-reel.mp4 (opcional para Post)"
                            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:border-sky-600 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={submittingPost}
                        onClick={() => void handleCreatePost(false)}
                        className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        <span>Agendar na Fila Recorrente</span>
                      </button>

                      <button
                        type="button"
                        disabled={submittingPost}
                        onClick={() => void handleCreatePost(true)}
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Publicar Agora na Página</span>
                      </button>
                    </div>
                  </div>

                  {/* Queue List */}
                  <div className="space-y-3">
                    <h4 className="font-display text-sm font-semibold text-zinc-900">
                      Fila de Posts & Reels ({posts.length})
                    </h4>

                    {posts.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-xs text-zinc-600">
                        Nenhuma publicação na fila ainda. Gere uma acima com IA e clique em Agendar.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {posts.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="inline-flex items-center gap-1 rounded bg-white border border-zinc-200 px-2 py-0.5 font-semibold text-zinc-800">
                                  {item.kind === 'reel' ? (
                                    <Film className="h-3 w-3 text-sky-600" />
                                  ) : (
                                    <CalendarClock className="h-3 w-3 text-sky-600" />
                                  )}
                                  <span>{item.kind === 'reel' ? 'Reel' : 'Post'}</span>
                                </span>
                                <span
                                  className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                                    item.status === 'published'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : item.status === 'failed'
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-sky-100 text-sky-800'
                                  }`}
                                >
                                  {item.status === 'published'
                                    ? 'Publicado'
                                    : item.status === 'failed'
                                    ? 'Falhou'
                                    : 'Agendado'}
                                </span>
                                <span className="font-mono text-[11px] text-zinc-600">
                                  {new Date(item.scheduledAtIso).toLocaleString('pt-BR')}
                                </span>
                                {item.recurrence !== 'once' && (
                                  <span className="rounded bg-zinc-200/80 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                                    {item.recurrence === 'daily'
                                      ? 'Diário'
                                      : item.recurrence === 'every_3_days'
                                      ? 'A cada 3 dias'
                                      : 'Semanal'}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                {item.status !== 'published' && (
                                  <button
                                    type="button"
                                    disabled={publishingId === item.id}
                                    onClick={() => void handlePublishExisting(item.id)}
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                                  >
                                    <Play className="h-3 w-3" />
                                    <span>
                                      {publishingId === item.id ? 'Enviando...' : 'Publicar'}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleDeletePost(item.id)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 bg-white text-rose-600 hover:bg-rose-50"
                                  title="Excluir"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <p className="text-xs text-zinc-800 whitespace-pre-line line-clamp-3">
                              {item.caption}
                            </p>
                            {item.lastError && (
                              <p className="text-[11px] font-medium text-rose-600">
                                Motivo: {item.lastError}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: ATENDIMENTO AUTOMÁTICO */}
              {activeTab === 'autoreply' && agentConfig && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveConfig}
                    className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:p-5 space-y-4"
                  >
                    <h3 className="font-display text-sm font-semibold text-zinc-950">
                      Regras de Resposta Instantânea (Comentários & Messenger/Direct)
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-white p-3 text-xs text-zinc-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={agentConfig.autoReplyComments}
                          onChange={(e) =>
                            setAgentConfig({
                              ...agentConfig,
                              autoReplyComments: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-sky-600"
                        />
                        <span>Responder comentários em vídeos</span>
                      </label>

                      <label className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-white p-3 text-xs text-zinc-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={agentConfig.autoReplyMessenger}
                          onChange={(e) =>
                            setAgentConfig({
                              ...agentConfig,
                              autoReplyMessenger: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-sky-600"
                        />
                        <span>Responder Messenger / Direct</span>
                      </label>

                      <label className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-white p-3 text-xs text-zinc-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={agentConfig.useAiForReplies}
                          onChange={(e) =>
                            setAgentConfig({
                              ...agentConfig,
                              useAiForReplies: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-emerald-600"
                        />
                        <span>Usar IA (Gemini) nas respostas</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700">
                          Link da sua Vitrine (enviado pelo agente)
                        </label>
                        <input
                          type="text"
                          value={agentConfig.showcaseUrl}
                          onChange={(e) =>
                            setAgentConfig({ ...agentConfig, showcaseUrl: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700">
                          Link direto do seu WhatsApp
                        </label>
                        <input
                          type="text"
                          value={agentConfig.whatsappUrl}
                          onChange={(e) =>
                            setAgentConfig({ ...agentConfig, whatsappUrl: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700">
                        Palavras-chave em comentários (deixe vazio para responder todos)
                      </label>
                      <input
                        type="text"
                        value={agentConfig.commentKeywords}
                        onChange={(e) =>
                          setAgentConfig({ ...agentConfig, commentKeywords: e.target.value })
                        }
                        placeholder="link, quero, preço, jogo, whatsapp"
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700">
                        Resposta padrão (usada como backup se a IA estiver desativada)
                      </label>
                      <textarea
                        rows={2}
                        value={agentConfig.fallbackReplyTemplate}
                        onChange={(e) =>
                          setAgentConfig({
                            ...agentConfig,
                            fallbackReplyTemplate: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={savingConfig}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{savingConfig ? 'Salvando...' : 'Salvar Regras de Atendimento'}</span>
                    </button>
                  </form>

                  {/* Interactive Test Simulator */}
                  <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 sm:p-5 space-y-3">
                    <h4 className="font-display text-sm font-semibold text-zinc-950">
                      Testar Resposta do Agente Agora (Simulação Local)
                    </h4>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <select
                        value={testChannel}
                        onChange={(e) =>
                          setTestChannel(e.target.value as 'comment' | 'messenger')
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:outline-none"
                      >
                        <option value="comment">Comentário em Vídeo</option>
                        <option value="messenger">Messenger / Direct</option>
                      </select>
                      <input
                        type="text"
                        value={testInput}
                        onChange={(e) => setTestInput(e.target.value)}
                        placeholder="Digite o que um visitante perguntaria..."
                        className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={testingReply}
                        onClick={() => void handleTestReply()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap"
                      >
                        {testingReply ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Bot className="h-3.5 w-3.5" />
                        )}
                        <span>Testar Resposta</span>
                      </button>
                    </div>
                    {testResult && (
                      <div className="rounded-lg border border-sky-200 bg-white p-3 text-xs text-zinc-800 whitespace-pre-line">
                        <span className="block mb-1 font-semibold text-sky-700">
                          Resposta que o agente enviará:
                        </span>
                        {testResult}
                      </div>
                    )}
                  </div>

                  {/* Logs */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-sm font-semibold text-zinc-900">
                        Histórico de Atendimentos ({logs.length})
                      </h4>
                      {logs.length > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch('/api/fb-agent/logs', {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${token}` },
                            });
                            setLogs([]);
                          }}
                          className="text-xs font-medium text-rose-600 hover:text-rose-800"
                        >
                          Limpar histórico
                        </button>
                      )}
                    </div>

                    {logs.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-5 text-center text-xs text-zinc-600">
                        Nenhum atendimento registrado ainda. Teste acima ou conecte o Webhook na aba Conexão Meta.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                        {logs.map((log) => (
                          <div
                            key={log.id}
                            className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-zinc-900">
                                {log.senderName} ·{' '}
                                <span className="font-mono text-[11px] text-sky-700">
                                  {log.channel}
                                </span>
                              </span>
                              <span className="font-mono text-[10px] text-zinc-500">
                                {new Date(log.createdAtIso).toLocaleString('pt-BR')}
                              </span>
                            </div>
                            <p className="text-zinc-600">
                              <strong className="text-zinc-800">Recebido:</strong> {log.incomingText}
                            </p>
                            <p className="text-zinc-800">
                              <strong className="text-emerald-700">Respondido:</strong>{' '}
                              {log.replyText}
                            </p>
                            {log.errorDetail && (
                              <p className="text-[11px] text-rose-600">{log.errorDetail}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: CONEXÃO META & SENHA */}
              {activeTab === 'connection' && agentConfig && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveConfig}
                    className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:p-5 space-y-4"
                  >
                    <div>
                      <h3 className="font-display text-sm font-semibold text-zinc-950">
                        Conexão com a Página do Facebook (Meta Graph API)
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                        Crie um app gratuito no painel <strong>developers.facebook.com</strong>, gere um <strong>Page Access Token</strong> com permissões <code className="font-mono">pages_manage_posts</code>, <code className="font-mono">pages_read_engagement</code> e <code className="font-mono">pages_messaging</code>, e configure o Webhook abaixo para respostas automáticas ao vivo.
                      </p>
                    </div>

                    <div className="rounded-lg border border-sky-200 bg-white p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-900">
                          URL do Webhook para colar no Painel da Meta
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopy('webhook', webhookUrl)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:text-sky-900"
                        >
                          {copiedKey === 'webhook' ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedKey === 'webhook' ? 'Copiado' : 'Copiar URL'}</span>
                        </button>
                      </div>
                      <p className="font-mono text-[11px] text-zinc-700 break-all">
                        {webhookUrl}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700">
                          Nome da Página
                        </label>
                        <input
                          type="text"
                          value={agentConfig.pageName}
                          onChange={(e) =>
                            setAgentConfig({ ...agentConfig, pageName: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700">
                          ID da Página do Facebook (Page ID)
                        </label>
                        <input
                          type="text"
                          value={agentConfig.pageId}
                          onChange={(e) =>
                            setAgentConfig({ ...agentConfig, pageId: e.target.value })
                          }
                          placeholder="Ex: 102938475612345"
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700">
                        Page Access Token{' '}
                        {agentConfig.hasPageToken && (
                          <span className="font-semibold text-emerald-700">
                            (Salvo no servidor — deixe vazio para manter)
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        value={pageAccessTokenInput}
                        onChange={(e) => setPageAccessTokenInput(e.target.value)}
                        placeholder={
                          agentConfig.hasPageToken
                            ? '•••••••••••••• (token já configurado)'
                            : 'Cole o Page Access Token da Meta'
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700">
                          Verify Token do Webhook{' '}
                          {agentConfig.hasVerifyToken && (
                            <span className="text-emerald-700 font-semibold">(Configurado)</span>
                          )}
                        </label>
                        <input
                          type="text"
                          value={verifyTokenInput}
                          onChange={(e) => setVerifyTokenInput(e.target.value)}
                          placeholder="Defina um código secreto p/ validar Webhook"
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700">
                          App Secret da Meta (Opcional, assina Webhook){' '}
                          {agentConfig.hasAppSecret && (
                            <span className="text-emerald-700 font-semibold">(Salvo)</span>
                          )}
                        </label>
                        <input
                          type="password"
                          value={appSecretInput}
                          onChange={(e) => setAppSecretInput(e.target.value)}
                          placeholder={
                            agentConfig.hasAppSecret
                              ? '••••••••••••••'
                              : 'Cole o App Secret (opcional)'
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingConfig}
                      className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{savingConfig ? 'Salvando...' : 'Salvar Conexão Meta'}</span>
                    </button>
                  </form>

                  {/* Password Management */}
                  {!authStatus.envManaged && (
                    <form
                      onSubmit={handleChangePassword}
                      className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:p-5 space-y-3"
                    >
                      <h4 className="font-display text-sm font-semibold text-zinc-950 flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-zinc-700" />
                        <span>Alterar Senha Exclusiva do Agente</span>
                      </h4>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          type="password"
                          value={newPasswordInput}
                          onChange={(e) => setNewPasswordInput(e.target.value)}
                          placeholder="Nova senha (mín. 4 caracteres)"
                          className="flex-1 min-w-[200px] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-sky-600 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={changingPassword}
                          className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                        >
                          {changingPassword ? 'Atualizando...' : 'Atualizar Senha'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
