import {
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Film,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Smartphone,
  Terminal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ADMIN_EMAIL } from '../defaults';
import {
  auth,
  clearAnalyticsEventsForAdmin,
  deleteContactMessageForAdmin,
  fetchAllProjectsForAdmin,
  fetchAnalyticsEventsForAdmin,
  fetchContactMessagesForAdmin,
  savePortfolioToFirestore,
} from '../firebaseAdmin';
import type {
  AnalyticsEventRecord,
  ContactMessageRecord,
  PortfolioConfig,
  ProjectItem,
  ProjectSide,
} from '../types';

export type AdminTab = 'video' | 'projects' | 'whatsapp' | 'messages' | 'analytics';

interface AdminModalProps {
  isOpen: boolean;
  initialTab: AdminTab;
  config: PortfolioConfig;
  onConfigSaved: (nextConfig: PortfolioConfig) => void;
  onClose: () => void;
}

const EXPRESS_TOKEN_KEY = 'vitrine_express_admin_token';

function readExpressToken(): string {
  try {
    return sessionStorage.getItem(EXPRESS_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  initialTab,
  config,
  onConfigSaved,
  onClose,
}) => {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [expressToken, setExpressToken] = useState<string>(() => readExpressToken());
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authInfoMessage, setAuthInfoMessage] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [serverAuthStatus, setServerAuthStatus] = useState<{
    checked: boolean;
    configured: boolean;
    envManaged: boolean;
  }>({ checked: false, configured: true, envManaged: false });
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [emailVerifiedFlag, setEmailVerifiedFlag] = useState(Boolean(auth.currentUser?.emailVerified));

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [draft, setDraft] = useState<PortfolioConfig>(config);
  const [existingProjects, setExistingProjects] = useState<ProjectItem[]>(config.projects);
  const [contactMessages, setContactMessages] = useState<ContactMessageRecord[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsEventRecord[]>([]);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [clearingAnalytics, setClearingAnalytics] = useState(false);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  // New project form
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newSide, setNewSide] = useState<ProjectSide>('both');
  const [newCategory, setNewCategory] = useState('Web App');
  const [newDesc, setNewDesc] = useState('');
  const [newThumb, setNewThumb] = useState('');
  const [newMode, setNewMode] = useState<'live' | 'poster'>('live');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setEmailVerifiedFlag(Boolean(currentUser?.emailVerified));
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const isMatchingAdminEmail =
    Boolean(user) && user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const isAdminUser = isMatchingAdminEmail && emailVerifiedFlag;
  const hasWorkspaceAccess = isAdminUser || Boolean(expressToken);

  const loadAnalytics = useCallback(async () => {
    if (!hasWorkspaceAccess) return;
    setLoadingAnalytics(true);
    try {
      const [fsRes, srvRes] = await Promise.allSettled([
        isAdminUser ? fetchAnalyticsEventsForAdmin() : Promise.resolve([] as AnalyticsEventRecord[]),
        expressToken
          ? fetch('/api/admin/analytics', {
              cache: 'no-store',
              headers: { Authorization: `Bearer ${expressToken}` },
            }).then(async (res) => {
              const ct = res.headers.get('content-type') || '';
              if (res.ok && ct.includes('application/json')) {
                const payload = (await res.json()) as { events?: AnalyticsEventRecord[] };
                return Array.isArray(payload.events) ? payload.events : [];
              }
              return [] as AnalyticsEventRecord[];
            })
          : Promise.resolve([] as AnalyticsEventRecord[]),
      ]);

      const merged = [
        ...(fsRes.status === 'fulfilled' ? fsRes.value : []),
        ...(srvRes.status === 'fulfilled' ? srvRes.value : []),
      ];

      // Deduplicate identical events emitted simultaneously to both Firestore and Express
      const seen = new Set<string>();
      const unique = merged
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .filter((ev) => {
          const bucket = Math.round(ev.createdAtMs / 5000);
          const sig = `${ev.eventType}|${ev.targetTitle}|${ev.deviceType}|${ev.os}|${ev.browser}|${bucket}`;
          if (seen.has(sig)) return false;
          seen.add(sig);
          return true;
        });

      setAnalyticsEvents(unique);
    } finally {
      setLoadingAnalytics(false);
    }
  }, [hasWorkspaceAccess, isAdminUser, expressToken]);

  useEffect(() => {
    if (!isOpen) return;
    setDraft(config);
    setExistingProjects(config.projects);
    setSaveMessage('');
    setSaveError('');

    fetch('/api/admin/status', { cache: 'no-store' })
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = (await res.json()) as { configured?: boolean; envManaged?: boolean };
          setServerAuthStatus({
            checked: true,
            configured: Boolean(data.configured),
            envManaged: Boolean(data.envManaged),
          });
        }
      })
      .catch(() => {
        setServerAuthStatus({ checked: true, configured: true, envManaged: false });
      });

    if (hasWorkspaceAccess) {
      void loadAnalytics();
    }

    if (!isAdminUser) return;

    let active = true;
    setLoadingAdminData(true);
    Promise.allSettled([
      fetchAllProjectsForAdmin(),
      fetchContactMessagesForAdmin(),
    ])
      .then(([projectsRes, messagesRes]) => {
        if (!active) return;
        if (projectsRes.status === 'fulfilled') {
          setExistingProjects(projectsRes.value);
          setDraft((prev) => ({ ...prev, projects: projectsRes.value }));
        } else {
          setSaveError('Não foi possível carregar a lista completa de projetos.');
        }
        if (messagesRes.status === 'fulfilled') {
          setContactMessages(messagesRes.value);
        }
      })
      .finally(() => {
        if (active) setLoadingAdminData(false);
      });

    return () => {
      active = false;
    };
  }, [config, isOpen, isAdminUser, hasWorkspaceAccess, loadAnalytics]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput) return;
    setAuthError('');
    setAuthInfoMessage('');
    setAuthLoading(true);
    try {
      let unlockedByServer = false;
      let serverWrongPassword = false;

      try {
        const endpoint =
          serverAuthStatus.checked && !serverAuthStatus.configured && !serverAuthStatus.envManaged
            ? '/api/admin/setup'
            : '/api/admin/login';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: passwordInput }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          if (res.ok) {
            const payload = (await res.json()) as { token?: string };
            if (payload.token) {
              setExpressToken(payload.token);
              setServerAuthStatus((prev) => ({ ...prev, configured: true }));
              try {
                sessionStorage.setItem(EXPRESS_TOKEN_KEY, payload.token);
              } catch {
                // ignore storage errors
              }
              unlockedByServer = true;
            }
          } else if (res.status === 401) {
            serverWrongPassword = true;
          }
        }
      } catch {
        // Static hosting without Express backend
      }

      if (unlockedByServer) {
        setPasswordInput('');
        // Also attempt Firebase Auth quietly in case Email/Password matches in Console
        try {
          const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, passwordInput);
          setEmailVerifiedFlag(Boolean(cred.user.emailVerified));
        } catch {
          // Express server session already unlocked the editor
        }
        return;
      }

      if (serverWrongPassword) {
        setAuthError('Senha incorreta.');
        return;
      }

      const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, passwordInput);
      setEmailVerifiedFlag(Boolean(cred.user.emailVerified));
      setPasswordInput('');
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Login por senha ainda não ativado no Firebase Console. Você pode entrar agora clicando em "Entrar com Google" abaixo.'
        );
      } else if (code === 'auth/user-not-found') {
        setAuthError(
          'Conta com senha ainda não cadastrada no Firebase. Use "Entrar com Google" abaixo para liberar na hora.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setAuthError('Senha incorreta.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Muitas tentativas seguidas. Aguarde um instante e tente novamente.');
      } else {
        setAuthError('Não foi possível validar a senha no momento.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthInfoMessage('');
    setAuthLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      setEmailVerifiedFlag(Boolean(cred.user.emailVerified));
    } catch {
      setAuthError('Não foi possível concluir o login com Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendPasswordReset = async () => {
    setAuthError('');
    setAuthInfoMessage('');
    setAuthLoading(true);
    try {
      await sendPasswordResetEmail(auth, ADMIN_EMAIL);
      setAuthInfoMessage(
        'Link para definir ou alterar a senha enviado para o e-mail de administrador.'
      );
    } catch {
      setAuthError(
        'Não foi possível enviar o e-mail de redefinição. Use "Entrar com Google" abaixo.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendVerification = async () => {
    if (!user) return;
    setAuthError('');
    setAuthInfoMessage('');
    setAuthLoading(true);
    try {
      await sendEmailVerification(user);
      setAuthInfoMessage('Link de confirmação enviado! Confirme no seu e-mail e clique em "Já confirmei".');
    } catch {
      setAuthError('Erro ao enviar confirmação. Tente novamente em instantes.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setAuthError('');
    setAuthLoading(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      const current = auth.currentUser;
      setUser(current);
      setEmailVerifiedFlag(Boolean(current?.emailVerified));
      if (!current?.emailVerified) {
        setAuthError('A confirmação ainda não foi concluída. Abra o link no seu e-mail primeiro.');
      }
    } catch {
      setAuthError('Não foi possível verificar agora.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    setAuthInfoMessage('');
    setPasswordInput('');
    setExpressToken('');
    try {
      sessionStorage.removeItem(EXPRESS_TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
    try {
      await signOut(auth);
    } catch {
      setAuthError('Erro ao bloquear o painel.');
    }
  };

  const parseJsonSafe = async <T,>(res: Response): Promise<T | null> => {
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return null;
    }
    try {
      return (await res.json()) as T;
    } catch {
      return null;
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!expressToken) {
      setSaveError('Para enviar um arquivo de vídeo do aparelho, bloqueie o painel e entre usando sua senha.');
      return;
    }

    if (file.size === 0) {
      setSaveError('O arquivo selecionado está vazio.');
      return;
    }

    if (file.size > 80 * 1024 * 1024) {
      setSaveError('O vídeo deve ter no máximo 80 MB.');
      return;
    }

    setUploadingVideo(true);
    setUploadProgress(0);
    setSaveError('');
    setSaveMessage('');

    try {
      const CHUNK_SIZE = 4 * 1024 * 1024; // 4 MB chunks (below Cloud Run 32 MB proxy cap)
      const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));

      const initRes = await fetch('/api/admin/upload-video/init', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${expressToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          totalSize: file.size,
          totalChunks,
        }),
      });

      if (initRes.status === 401) {
        setExpressToken('');
        sessionStorage.removeItem(EXPRESS_TOKEN_KEY);
        setSaveError('Sessão expirada. Digite a senha novamente.');
        return;
      }

      const initData = await parseJsonSafe<{ uploadId?: string; error?: string }>(initRes);
      if (!initData) {
        setSaveError(
          'O servidor não aceitou envio direto neste endereço. Cole o link do vídeo (YouTube, Vimeo ou MP4) no campo URL acima.'
        );
        return;
      }
      if (!initRes.ok || !initData.uploadId) {
        setSaveError(initData.error || 'Não foi possível iniciar o envio do vídeo.');
        return;
      }

      const { uploadId } = initData;

      for (let i = 0; i < totalChunks; i += 1) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(file.size, start + CHUNK_SIZE);
        const chunkBlob = file.slice(start, end);

        const chunkRes = await fetch(
          `/api/admin/upload-video/chunk/${encodeURIComponent(uploadId)}/${i}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${expressToken}`,
              'Content-Type': 'application/octet-stream',
            },
            body: chunkBlob,
          }
        );

        if (chunkRes.status === 401) {
          setExpressToken('');
          sessionStorage.removeItem(EXPRESS_TOKEN_KEY);
          setSaveError('Sessão expirada durante o envio. Digite a senha novamente.');
          return;
        }

        const chunkData = await parseJsonSafe<{ receivedIndex?: number; error?: string }>(chunkRes);
        if (!chunkRes.ok || !chunkData) {
          setSaveError(chunkData?.error || 'Falha ao enviar uma parte do vídeo. Tente novamente.');
          return;
        }

        setUploadProgress(Math.round(((i + 1) / totalChunks) * 100));
      }

      const completeRes = await fetch(
        `/api/admin/upload-video/complete/${encodeURIComponent(uploadId)}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${expressToken}`,
          },
        }
      );

      const completeData = await parseJsonSafe<{
        url?: string;
        config?: PortfolioConfig;
        error?: string;
      }>(completeRes);
      if (!completeRes.ok || !completeData?.url) {
        setSaveError(completeData?.error || 'Falha ao finalizar o envio do arquivo de vídeo.');
        return;
      }

      const nextDraft: PortfolioConfig = {
        ...draft,
        ...(completeData.config || {}),
        videoUrl: completeData.url,
        mirrorVideoOnSides: true,
        projects: draft.projects.length > 0 ? draft.projects : (completeData.config?.projects || []),
      };
      setDraft(nextDraft);
      onConfigSaved(nextDraft);
      await handleSaveConfig(nextDraft);
    } catch {
      setSaveError('Erro de conexão ao enviar o arquivo de vídeo. Tente novamente.');
    } finally {
      setUploadingVideo(false);
      setUploadProgress(null);
    }
  };

  const handleSaveConfig = async (configToSave: PortfolioConfig = draft) => {
    if (!hasWorkspaceAccess) return;
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    try {
      let latestSaved = configToSave;

      if (expressToken) {
        const res = await fetch('/api/admin/config', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${expressToken}`,
          },
          body: JSON.stringify(configToSave),
        });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          latestSaved = (await res.json()) as PortfolioConfig;
        } else if (res.status === 401) {
          setExpressToken('');
          sessionStorage.removeItem(EXPRESS_TOKEN_KEY);
        }
      }

      if (isAdminUser) {
        latestSaved = await savePortfolioToFirestore(latestSaved, existingProjects);
        setExistingProjects(latestSaved.projects);
      }

      setDraft(latestSaved);
      onConfigSaved(latestSaved);
      setSaveMessage(
        isAdminUser
          ? 'Vídeo e configurações publicados no Firebase!'
          : 'Vídeo e configurações salvos na vitrine!'
      );
      window.setTimeout(() => setSaveMessage(''), 3000);
    } catch {
      setSaveError(
        'Erro ao salvar configurações. Confira se o link começa com http:// ou https://.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    if (draft.projects.length >= 100) {
      setSaveError('Limite máximo de 100 projetos atingido.');
      return;
    }
    const sideItems = draft.projects.filter((p) => p.side === newSide);
    const nextOrder = sideItems.length > 0 ? Math.max(...sideItems.map((p) => p.order)) + 1 : 1;

    const item: ProjectItem = {
      id: `proj-${Date.now()}`,
      title: newTitle.trim(),
      url: newUrl.trim(),
      side: newSide,
      category: newCategory.trim() || 'Projeto Web',
      description: newDesc.trim(),
      thumbnailUrl: newThumb.trim(),
      previewMode: newMode,
      visible: true,
      order: nextOrder,
    };

    const nextDraft = {
      ...draft,
      projects: [...draft.projects, item],
    };
    setDraft(nextDraft);
    setNewTitle('');
    setNewUrl('');
    setNewDesc('');
    setNewThumb('');
  };

  const updateProject = (id: string, patch: Partial<ProjectItem>) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const removeProject = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }));
  };

  const moveProject = (id: string, direction: -1 | 1) => {
    const sorted = [...draft.projects].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((p) => p.id === id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;

    const copy = [...sorted];
    const [moved] = copy.splice(idx, 1);
    copy.splice(swapIdx, 0, moved);

    setDraft((prev) => ({
      ...prev,
      projects: copy.map((item, i) => ({ ...item, order: i + 1 })),
    }));
  };

  const sortedProjects = [...draft.projects].sort((a, b) => a.order - b.order);

  const analyticsSummary = useMemo(() => {
    let pageViews = 0;
    let projectClicks = 0;
    let whatsappClicks = 0;
    let mobileCount = 0;
    let desktopCount = 0;
    const topTargets = new Map<string, number>();

    for (const ev of analyticsEvents) {
      if (ev.eventType === 'page_view') pageViews += 1;
      if (ev.eventType === 'project_open' || ev.eventType === 'flash_cinema') {
        projectClicks += 1;
      }
      if (ev.eventType === 'whatsapp_click') whatsappClicks += 1;
      if (ev.deviceType === 'Celular' || ev.deviceType === 'Tablet') {
        mobileCount += 1;
      } else {
        desktopCount += 1;
      }
      if (ev.eventType !== 'page_view') {
        topTargets.set(ev.targetTitle, (topTargets.get(ev.targetTitle) || 0) + 1);
      }
    }

    const ranking = [...topTargets.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      pageViews,
      projectClicks,
      whatsappClicks,
      mobileCount,
      desktopCount,
      ranking,
    };
  }, [analyticsEvents]);

  const handleClearAnalytics = async () => {
    setClearingAnalytics(true);
    try {
      const firestoreIds = analyticsEvents
        .filter((ev) => !ev.id.startsWith('srv-'))
        .map((ev) => ev.id);

      await Promise.allSettled([
        isAdminUser && firestoreIds.length > 0
          ? clearAnalyticsEventsForAdmin(firestoreIds)
          : Promise.resolve(),
        expressToken
          ? fetch('/api/admin/analytics', {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${expressToken}` },
            })
          : Promise.resolve(),
      ]);
      setAnalyticsEvents([]);
    } catch {
      setSaveError('Não foi possível limpar o histórico de acessos.');
    } finally {
      setClearingAnalytics(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Painel Administrativo"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 bg-zinc-900/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Painel Administrativo
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {(user || expressToken) && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Bloquear</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
              aria-label="Fechar painel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Auth Gate OR Admin Workspace */}
        {!authReady && !expressToken ? (
          <div className="flex flex-1 items-center justify-center p-10 text-xs text-zinc-400">
            Verificando sessão...
          </div>
        ) : !hasWorkspaceAccess && !user ? (
          <div className="flex flex-1 items-center justify-center overflow-y-auto p-6 sm:p-10">
            <form
              onSubmit={handlePasswordSignIn}
              className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
            >
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-semibold text-white">
                  {serverAuthStatus.checked && !serverAuthStatus.configured && !serverAuthStatus.envManaged
                    ? 'Definir Senha Inicial'
                    : 'Acesso Restrito'}
                </h3>
                <p className="text-xs leading-relaxed text-zinc-400">
                  {serverAuthStatus.checked && !serverAuthStatus.configured && !serverAuthStatus.envManaged
                    ? 'Escolha a senha administrativa para proteger o envio de vídeo e a publicação de projetos.'
                    : 'Digite a senha para enviar vídeo de apresentação, editar projetos e configurar a vitrine.'}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Senha de acesso
                </label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Digite a senha"
                  required
                  autoFocus
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {authInfoMessage && (
                <p className="text-xs font-medium text-emerald-400">{authInfoMessage}</p>
              )}
              {authError && (
                <p className="text-xs font-medium text-rose-400">{authError}</p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
              >
                {authLoading
                  ? 'Verificando...'
                  : serverAuthStatus.checked && !serverAuthStatus.configured && !serverAuthStatus.envManaged
                  ? 'Salvar Senha e Entrar'
                  : 'Entrar com Senha'}
              </button>

              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-60"
              >
                Entrar com Google
              </button>

              <button
                type="button"
                disabled={authLoading}
                onClick={handleSendPasswordReset}
                className="w-full text-center text-xs font-medium text-zinc-400 transition-colors hover:text-emerald-400 disabled:opacity-60"
              >
                Definir ou alterar senha por e-mail
              </button>
            </form>
          </div>
        ) : !hasWorkspaceAccess && !isMatchingAdminEmail ? (
          <div className="flex flex-1 items-center justify-center overflow-y-auto p-6 sm:p-10">
            <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4 text-center">
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-semibold text-white">
                  Sessão anterior detectada
                </h3>
                <p className="text-xs leading-relaxed text-zinc-400">
                  Clique abaixo para entrar usando a senha administrativa.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-white"
              >
                <LogOut className="h-4 w-4" />
                <span>Entrar com Senha</span>
              </button>
            </div>
          </div>
        ) : !hasWorkspaceAccess && !isAdminUser ? (
          <div className="flex flex-1 items-center justify-center overflow-y-auto p-6 sm:p-10">
            <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4 text-center">
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-semibold text-white">
                  Confirmação necessária
                </h3>
                <p className="text-xs leading-relaxed text-zinc-400">
                  Para liberar as alterações no Firebase, confirme uma única vez o e-mail de segurança.
                </p>
              </div>

              {authInfoMessage && (
                <p className="text-xs font-medium text-emerald-400">{authInfoMessage}</p>
              )}
              {authError && (
                <p className="text-xs font-medium text-rose-400">{authError}</p>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleSendVerification}
                  disabled={authLoading}
                  className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
                >
                  Enviar link de confirmação
                </button>
                <button
                  type="button"
                  onClick={handleRefreshVerification}
                  disabled={authLoading}
                  className="w-full rounded-lg bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white disabled:opacity-60"
                >
                  Já confirmei, continuar
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto border-b border-zinc-800 bg-zinc-950 px-5 py-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('video')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'video'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>Vídeo & Descrições</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'projects'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Abas & Links ({draft.projects.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('whatsapp')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'whatsapp'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('messages')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'messages'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Mensagens ({contactMessages.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('analytics');
                  void loadAnalytics();
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'analytics'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                <span>Acessos & Cliques ({analyticsEvents.length})</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {loadingAdminData && (
                <p className="text-xs text-zinc-400">Sincronizando dados com o Firebase...</p>
              )}

              {activeTab === 'video' && (
                <div className="space-y-6">
                  {/* Video URL Selection + Upload */}
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-white">
                          Vídeo de Apresentação na Vitrine
                        </h3>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          Cole o link de um vídeo do YouTube, Vimeo ou MP4 direto, ou envie um vídeo do seu aparelho.
                        </p>
                      </div>

                      {draft.videoUrl && (
                        <button
                          type="button"
                          onClick={() => setDraft({ ...draft, videoUrl: '' })}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:border-rose-500/40"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Remover vídeo</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          URL do Vídeo (YouTube, Vimeo ou link direto MP4)
                        </label>
                        <input
                          type="text"
                          value={draft.videoUrl}
                          onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })}
                          placeholder="https://youtube.com/watch?v=... ou https://.../video.mp4"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Título na barra do vídeo
                        </label>
                        <input
                          type="text"
                          value={draft.videoTitle}
                          onChange={(e) => setDraft({ ...draft, videoTitle: e.target.value })}
                          placeholder="Apresentação dos Projetos"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {expressToken ? (
                      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500">
                          {uploadingVideo ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>
                                {uploadProgress !== null
                                  ? `Enviando vídeo (${uploadProgress}%)...`
                                  : 'Enviando vídeo...'}
                              </span>
                            </>
                          ) : (
                            <>
                              <Upload className="h-3.5 w-3.5" />
                              <span>Enviar MP4 / WebM / MOV do Aparelho</span>
                            </>
                          )}
                          <input
                            type="file"
                            accept="video/*,.mp4,.webm,.mov,.m4v,.3gp,.mkv"
                            disabled={uploadingVideo}
                            onChange={handleVideoFileUpload}
                            className="sr-only"
                          />
                        </label>
                        <span className="text-[11px] text-zinc-400">
                          Envie direto do celular ou computador (até 80 MB).
                        </span>
                      </div>
                    ) : (
                      <p className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2.5 text-[11px] text-zinc-400">
                        Para enviar um arquivo de vídeo do aparelho, bloqueie o painel e entre usando sua senha. Se preferir, cole o link do vídeo no campo URL acima.
                      </p>
                    )}

                    <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={draft.mirrorVideoOnSides}
                        onChange={(e) =>
                          setDraft({ ...draft, mirrorVideoOnSides: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-zinc-700 bg-zinc-950 accent-emerald-500"
                      />
                      <span>
                        Exibir vídeo de apresentação em destaque na vitrine
                      </span>
                    </label>
                  </div>

                  {/* Brand & Top Description */}
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Cabeçalho & Descrição em Cima do Vídeo
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Nome da Marca (Topo)
                        </label>
                        <input
                          type="text"
                          value={draft.brandName}
                          onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Subtítulo Superior (Destaque)
                        </label>
                        <input
                          type="text"
                          value={draft.topKicker}
                          onChange={(e) => setDraft({ ...draft, topKicker: e.target.value })}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Título Principal (Acima do Vídeo)
                      </label>
                      <input
                        type="text"
                        value={draft.topTitle}
                        onChange={(e) => setDraft({ ...draft, topTitle: e.target.value })}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Descrição em Cima do Vídeo
                      </label>
                      <textarea
                        rows={3}
                        value={draft.topDescription}
                        onChange={(e) => setDraft({ ...draft, topDescription: e.target.value })}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Bottom Description */}
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Descrição em Baixo do Vídeo
                    </h3>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Título Inferior
                      </label>
                      <input
                        type="text"
                        value={draft.bottomTitle}
                        onChange={(e) => setDraft({ ...draft, bottomTitle: e.target.value })}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Texto / Descrição Completa (Abaixo do Vídeo)
                      </label>
                      <textarea
                        rows={4}
                        value={draft.bottomDescription}
                        onChange={(e) => setDraft({ ...draft, bottomDescription: e.target.value })}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'projects' && (
                <div className="space-y-6">
                  {expressToken && !serverAuthStatus.envManaged && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 py-3">
                      <div className="text-xs text-zinc-300">
                        <span className="font-semibold text-white">Senha do painel:</span>{' '}
                        <span className="text-zinc-400">
                          altere quando quiser para proteger a postagem de projetos.
                        </span>
                      </div>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const nextPw = newAdminPassword.trim();
                          if (nextPw.length < 4) {
                            setSaveError('A nova senha deve ter pelo menos 4 caracteres.');
                            return;
                          }
                          setChangingPassword(true);
                          setSaveError('');
                          setSaveMessage('');
                          try {
                            const res = await fetch('/api/admin/change-password', {
                              method: 'POST',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${expressToken}`,
                              },
                              body: JSON.stringify({ newPassword: nextPw }),
                            });
                            const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
                            if (!res.ok) {
                              setSaveError(data?.error || 'Não foi possível alterar a senha.');
                            } else {
                              setNewAdminPassword('');
                              setSaveMessage('Senha do painel atualizada com sucesso!');
                              window.setTimeout(() => setSaveMessage(''), 3000);
                            }
                          } catch {
                            setSaveError('Erro de conexão ao atualizar a senha.');
                          } finally {
                            setChangingPassword(false);
                          }
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="password"
                          value={newAdminPassword}
                          onChange={(e) => setNewAdminPassword(e.target.value)}
                          placeholder="Nova senha (mín. 4 caracteres)"
                          className="w-44 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={changingPassword}
                          className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white disabled:opacity-60 whitespace-nowrap"
                        >
                          {changingPassword ? 'Salvando...' : 'Alterar Senha'}
                        </button>
                      </form>
                    </div>
                  )}

                  {/* Add Project Form */}
                  <form
                    onSubmit={handleAddProject}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4"
                  >
                    <h3 className="font-display text-sm font-semibold text-white">
                      Adicionar Novo Link / Projeto nas Abas
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Nome do Projeto</label>
                        <input
                          type="text"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder="Ex: Loja Virtual Moda"
                          required
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Link do Projeto (Site ou Vídeo)</label>
                        <input
                          type="text"
                          value={newUrl}
                          onChange={(e) => setNewUrl(e.target.value)}
                          placeholder="https://meu-projeto.vercel.app"
                          required
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Onde exibir</label>
                        <select
                          value={newSide}
                          onChange={(e) => setNewSide(e.target.value as ProjectSide)}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        >
                          <option value="both">Ambos os lados (Esquerda e Direita)</option>
                          <option value="left">Somente Lado Esquerdo</option>
                          <option value="right">Somente Lado Direito</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Categoria</label>
                        <input
                          type="text"
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value)}
                          placeholder="Sistema Web, Loja..."
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Modo Inicial do Quadro</label>
                        <select
                          value={newMode}
                          onChange={(e) => setNewMode(e.target.value as 'live' | 'poster')}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        >
                          <option value="live">Ao Vivo (Site no Quadro)</option>
                          <option value="poster">Capa (Imagem + Botão Ao Vivo)</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Imagem de Capa (Opcional)</label>
                        <input
                          type="text"
                          value={newThumb}
                          onChange={(e) => setNewThumb(e.target.value)}
                          placeholder="https://... (opcional)"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-zinc-300">Descrição curta</label>
                      <input
                        type="text"
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="Resumo do que o cliente encontra neste projeto"
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Adicionar à Lista</span>
                    </button>
                  </form>

                  {/* Posted Projects List */}
                  <div className="space-y-3">
                    <h4 className="font-display text-sm font-semibold text-zinc-200">
                      Projetos e Links Postados ({sortedProjects.length} / 100)
                    </h4>

                    {sortedProjects.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-6 text-center text-xs text-zinc-500">
                        Nenhum projeto ou link postado ainda. Use o formulário acima para adicionar.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {sortedProjects.map((proj, index) => (
                          <div
                            key={proj.id}
                            className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                                #{index + 1} ·{' '}
                                {proj.side === 'both'
                                  ? 'Esquerda e Direita'
                                  : proj.side === 'left'
                                  ? 'Esquerda'
                                  : 'Direita'}
                              </span>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => moveProject(proj.id, -1)}
                                  disabled={index === 0}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-zinc-300 hover:text-white disabled:opacity-40"
                                  title="Subir"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveProject(proj.id, 1)}
                                  disabled={index === sortedProjects.length - 1}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-zinc-300 hover:text-white disabled:opacity-40"
                                  title="Descer"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <select
                                  value={proj.side}
                                  onChange={(e) =>
                                    updateProject(proj.id, {
                                      side: e.target.value as ProjectSide,
                                    })
                                  }
                                  className="h-7 rounded-md border border-zinc-800 bg-zinc-950 px-2 text-[11px] font-medium text-zinc-300 focus:outline-none"
                                >
                                  <option value="both">Ambos os lados</option>
                                  <option value="left">Esquerda</option>
                                  <option value="right">Direita</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateProject(proj.id, { visible: !proj.visible })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:text-white"
                                >
                                  {proj.visible ? (
                                    <>
                                      <Eye className="h-3 w-3 text-emerald-400" />
                                      <span>Visível</span>
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="h-3 w-3 text-zinc-500" />
                                      <span>Oculto</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeProject(proj.id)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-rose-400 hover:bg-rose-950/40"
                                  title="Remover projeto"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <input
                                type="text"
                                value={proj.title}
                                onChange={(e) =>
                                  updateProject(proj.id, { title: e.target.value })
                                }
                                placeholder="Nome do projeto"
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                              <input
                                type="text"
                                value={proj.url}
                                onChange={(e) =>
                                  updateProject(proj.id, { url: e.target.value })
                                }
                                placeholder="https://..."
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <input
                                type="text"
                                value={proj.category}
                                onChange={(e) =>
                                  updateProject(proj.id, { category: e.target.value })
                                }
                                placeholder="Categoria"
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                              <select
                                value={proj.previewMode}
                                onChange={(e) =>
                                  updateProject(proj.id, {
                                    previewMode: e.target.value as 'live' | 'poster',
                                  })
                                }
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              >
                                <option value="live">Exibição: Site Ao Vivo</option>
                                <option value="poster">Exibição: Capa + Botão Ao Vivo</option>
                              </select>
                              <input
                                type="text"
                                value={proj.description}
                                onChange={(e) =>
                                  updateProject(proj.id, { description: e.target.value })
                                }
                                placeholder="Descrição curta"
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'whatsapp' && (
                <div className="space-y-6">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Configuração do WhatsApp de Contato
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Número com DDD (somente dígitos)
                        </label>
                        <input
                          type="text"
                          value={draft.whatsappNumber}
                          onChange={(e) =>
                            setDraft({ ...draft, whatsappNumber: e.target.value })
                          }
                          placeholder="5596981153517"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Número exibido na tela
                        </label>
                        <input
                          type="text"
                          value={draft.whatsappDisplay}
                          onChange={(e) =>
                            setDraft({ ...draft, whatsappDisplay: e.target.value })
                          }
                          placeholder="(96) 98115-3517"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Texto do botão
                      </label>
                      <input
                        type="text"
                        value={draft.whatsappCtaLabel}
                        onChange={(e) =>
                          setDraft({ ...draft, whatsappCtaLabel: e.target.value })
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Mensagem automática no WhatsApp
                      </label>
                      <textarea
                        rows={3}
                        value={draft.whatsappMessage}
                        onChange={(e) =>
                          setDraft({ ...draft, whatsappMessage: e.target.value })
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'messages' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Contatos enviados pelo formulário
                    </h3>
                    <span className="font-mono text-xs text-zinc-400 tabular-nums">
                      {contactMessages.length} recebidas
                    </span>
                  </div>

                  {contactMessages.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-6 text-center text-xs text-zinc-500">
                      Nenhuma mensagem recebida pelo formulário ainda.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {contactMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs">
                              <span className="font-semibold text-white">{msg.senderName}</span>
                              <span className="mx-1.5 text-zinc-600">·</span>
                              <span className="font-mono text-emerald-400">{msg.senderEmail}</span>
                              {msg.senderWhatsapp && (
                                <>
                                  <span className="mx-1.5 text-zinc-600">·</span>
                                  <span className="font-mono text-zinc-300">{msg.senderWhatsapp}</span>
                                </>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-zinc-500">
                                {msg.createdAtLabel}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await deleteContactMessageForAdmin(msg.id);
                                    setContactMessages((prev) =>
                                      prev.filter((m) => m.id !== msg.id)
                                    );
                                  } catch {
                                    setSaveError('Erro ao remover mensagem.');
                                  }
                                }}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-rose-400 hover:bg-rose-950/40"
                                title="Apagar mensagem"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <p className="text-[11px] font-medium text-zinc-400">
                            Interesse: {msg.projectTitle}
                          </p>
                          <p className="text-xs leading-relaxed text-zinc-200 whitespace-pre-line">
                            {msg.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'analytics' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-white">
                        Terminal de Acessos e Cliques (Anônimo)
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        Mostra tipo de dispositivo, sistema, navegador, região aproximada e cliques nos projetos — sem câmera, sem nome pessoal e sem salvar endereço IP.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void loadAnalytics()}
                        disabled={loadingAnalytics}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:text-white disabled:opacity-60"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${loadingAnalytics ? 'animate-spin' : ''}`} />
                        <span>Atualizar</span>
                      </button>
                      {analyticsEvents.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearAnalytics}
                          disabled={clearingAnalytics}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-950/60 disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{clearingAnalytics ? 'Limpando...' : 'Limpar'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Summary Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                      <p className="text-[11px] font-medium text-zinc-400">Visitas Registradas</p>
                      <p className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                        {analyticsSummary.pageViews}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                      <p className="text-[11px] font-medium text-zinc-400">Cliques em Projetos</p>
                      <p className="mt-1 font-display text-xl font-bold text-emerald-400 tabular-nums">
                        {analyticsSummary.projectClicks}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                      <p className="text-[11px] font-medium text-zinc-400">Cliques no WhatsApp</p>
                      <p className="mt-1 font-display text-xl font-bold text-sky-400 tabular-nums">
                        {analyticsSummary.whatsappClicks}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                      <p className="text-[11px] font-medium text-zinc-400">Celular / PC</p>
                      <p className="mt-1 flex items-center gap-2 font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Smartphone className="h-3.5 w-3.5" />
                          {analyticsSummary.mobileCount}
                        </span>
                        <span className="text-zinc-600">/</span>
                        <span className="inline-flex items-center gap-1 text-zinc-200">
                          <Monitor className="h-3.5 w-3.5" />
                          {analyticsSummary.desktopCount}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Top Clicked Targets */}
                  {analyticsSummary.ranking.length > 0 && (
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                        <Activity className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Áreas e Projetos Mais Acessados</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {analyticsSummary.ranking.map(([label, count]) => (
                          <div
                            key={label}
                            className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2 text-xs"
                          >
                            <span className="truncate text-zinc-200">{label}</span>
                            <span className="font-mono font-semibold text-emerald-400 tabular-nums shrink-0">
                              {count} {count === 1 ? 'clique' : 'cliques'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Terminal Activity Log */}
                  <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#050507]">
                    <div className="flex items-center justify-between border-b border-zinc-800/90 bg-zinc-900/90 px-4 py-2">
                      <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
                        <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                        <span>vitrine-analytics ~ acessos-anonimos</span>
                      </div>
                      <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                        {analyticsEvents.length} registros
                      </span>
                    </div>

                    <div className="reviews-scrollbar max-h-[320px] overflow-y-auto p-3.5 font-mono text-[11px] leading-relaxed">
                      {loadingAnalytics && analyticsEvents.length === 0 ? (
                        <p className="text-zinc-500">Carregando registros de acesso...</p>
                      ) : analyticsEvents.length === 0 ? (
                        <p className="text-zinc-500">
                          Nenhum acesso ou clique registrado ainda. Assim que visitantes navegarem pela vitrine, os eventos aparecerão aqui.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {analyticsEvents.map((ev) => {
                            const actionText =
                              ev.eventType === 'page_view'
                                ? 'Entrou na vitrine'
                                : ev.eventType === 'project_open'
                                ? `Abriu projeto "${ev.targetTitle}"`
                                : ev.eventType === 'whatsapp_click'
                                ? `Clicou em ${ev.targetTitle}`
                                : ev.eventType === 'video_play'
                                ? `Reproduziu vídeo "${ev.targetTitle}"`
                                : ev.eventType === 'flash_cinema'
                                ? `Abriu Flash Cinema "${ev.targetTitle}"`
                                : `Iniciou chat sobre "${ev.targetTitle}"`;

                            return (
                              <div
                                key={ev.id}
                                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded px-2 py-1 hover:bg-zinc-900/70"
                              >
                                <span className="text-zinc-500 shrink-0">[{ev.createdAtLabel}]</span>
                                <span className="text-emerald-400 shrink-0">
                                  {ev.deviceType} ({ev.os} · {ev.browser})
                                </span>
                                {ev.regionLabel && (
                                  <span className="text-sky-400 shrink-0">
                                    · {ev.regionLabel}
                                  </span>
                                )}
                                <span className="text-zinc-200">· {actionText}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Save Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-900/90 px-5 py-3.5">
              <div className="text-xs">
                {saveMessage && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                    <Check className="h-3.5 w-3.5" />
                    {saveMessage}
                  </span>
                )}
                {saveError && <span className="font-medium text-rose-400">{saveError}</span>}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveConfig(draft)}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Salvando...' : 'Salvar Tudo na Vitrine'}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
