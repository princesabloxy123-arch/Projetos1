import {
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Film,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ADMIN_EMAIL } from '../defaults';
import {
  auth,
  deleteContactMessageForAdmin,
  fetchAllProjectsForAdmin,
  fetchContactMessagesForAdmin,
  savePortfolioToFirestore,
} from '../firebaseAdmin';
import type {
  ContactMessageRecord,
  PortfolioConfig,
  ProjectItem,
  ProjectSide,
} from '../types';

export type AdminTab = 'video' | 'projects' | 'whatsapp' | 'messages';

interface AdminModalProps {
  isOpen: boolean;
  initialTab: AdminTab;
  config: PortfolioConfig;
  onConfigSaved: (nextConfig: PortfolioConfig) => void;
  onClose: () => void;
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
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authInfoMessage, setAuthInfoMessage] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [emailVerifiedFlag, setEmailVerifiedFlag] = useState(Boolean(auth.currentUser?.emailVerified));

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [draft, setDraft] = useState<PortfolioConfig>(config);
  const [existingProjects, setExistingProjects] = useState<ProjectItem[]>(config.projects);
  const [contactMessages, setContactMessages] = useState<ContactMessageRecord[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  const [saving, setSaving] = useState(false);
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

  useEffect(() => {
    if (!isOpen) return;
    setDraft(config);
    setExistingProjects(config.projects);
    setSaveMessage('');
    setSaveError('');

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
  }, [config, isOpen, isAdminUser]);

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
          'Ative o login por E-mail/senha no Console do Firebase (Authentication > Sign-in method).'
        );
      } else if (code === 'auth/user-not-found') {
        setAuthError(
          'Conta de administrador ainda não criada no Firebase Authentication. Cadastre o e-mail e a senha no Console do Firebase.'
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

  const handleSendPasswordReset = async () => {
    setAuthError('');
    setAuthInfoMessage('');
    setAuthLoading(true);
    try {
      await sendPasswordResetEmail(auth, ADMIN_EMAIL);
      setAuthInfoMessage(
        `Link para definir ou alterar a senha enviado para ${ADMIN_EMAIL}.`
      );
    } catch {
      setAuthError(
        'Não foi possível enviar o e-mail de redefinição. Verifique no Console do Firebase se o login por E-mail/senha está ativo.'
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
    try {
      await signOut(auth);
    } catch {
      setAuthError('Erro ao bloquear o painel.');
    }
  };

  const handleSaveConfig = async (configToSave: PortfolioConfig = draft) => {
    if (!isAdminUser) return;
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    try {
      const saved = await savePortfolioToFirestore(configToSave, existingProjects);
      setExistingProjects(saved.projects);
      setDraft(saved);
      onConfigSaved(saved);
      setSaveMessage('Configurações salvas e publicadas no Firebase!');
      window.setTimeout(() => setSaveMessage(''), 3000);
    } catch {
      setSaveError(
        'Erro ao salvar no Firebase. Confira se os links começam com http:// ou https:// e se sua conta tem permissão.'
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
            {user && (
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
        {!authReady ? (
          <div className="flex flex-1 items-center justify-center p-10 text-xs text-zinc-400">
            Verificando sessão...
          </div>
        ) : !user ? (
          <div className="flex flex-1 items-center justify-center overflow-y-auto p-6 sm:p-10">
            <form
              onSubmit={handlePasswordSignIn}
              className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
            >
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-semibold text-white">
                  Acesso Restrito
                </h3>
                <p className="text-xs leading-relaxed text-zinc-400">
                  Digite a senha para abrir, postar ou editar os projetos e configurar a vitrine.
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
                className="w-full rounded-lg bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-white disabled:opacity-60"
              >
                {authLoading ? 'Verificando...' : 'Entrar no Painel'}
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
        ) : !isMatchingAdminEmail ? (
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
        ) : !isAdminUser ? (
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
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {loadingAdminData && (
                <p className="text-xs text-zinc-400">Sincronizando dados com o Firebase...</p>
              )}

              {activeTab === 'video' && (
                <div className="space-y-6">
                  {/* Video URL Selection */}
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-white">
                        Vídeo Central de Apresentação
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        Cole o link de um vídeo do YouTube, Vimeo ou arquivo MP4 direto (hospedado na web ou Firebase Storage).
                      </p>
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
                        Exibir cópia pequena deste vídeo rolando nas laterais e na base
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
