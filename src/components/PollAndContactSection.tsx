import {
  BarChart3,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Send,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CHAT_WHATSAPP_NUMBER,
  CONTACT_EMAIL,
} from '../data/projectBookData';
import {
  fetchPollCounts,
  INITIAL_POLL_BASELINE,
  submitContactMessage,
  submitPollVote,
} from '../firebase';
import type { PollCounts, PollOptionKey, ProjectItem } from '../types';

interface PollAndContactSectionProps {
  projects: ProjectItem[];
}

const POLL_STORAGE_KEY = 'vitrine_poll_voted_v1';

const POLL_OPTIONS: ReadonlyArray<{
  key: PollOptionKey;
  label: string;
  hint: string;
}> = [
  {
    key: 'excelente',
    label: 'Excelente — Tecnologia e visual impressionantes',
    hint: 'Projetos modernos e prontos para uso real',
  },
  {
    key: 'inovador',
    label: 'Muito inovador — Ideias criativas e diferenciadas',
    hint: 'Soluções com IA, 3D e automação inteligente',
  },
  {
    key: 'muito_bom',
    label: 'Muito bom — Fácil de navegar e entender',
    hint: 'Apresentação clara para qualquer visitante',
  },
  {
    key: 'quero_contratar',
    label: 'Quero um projeto parecido para o meu negócio',
    hint: 'Tenho interesse em desenvolver uma solução própria',
  },
];

export const PollAndContactSection: React.FC<PollAndContactSectionProps> = ({
  projects,
}) => {
  const visibleProjects = useMemo(
    () => projects.filter((p) => p.visible).sort((a, b) => a.order - b.order),
    [projects]
  );

  // Poll State
  const [counts, setCounts] = useState<PollCounts>(() => ({
    ...INITIAL_POLL_BASELINE,
  }));
  const [votedOption, setVotedOption] = useState<PollOptionKey | null>(() => {
    try {
      const saved = localStorage.getItem(POLL_STORAGE_KEY) as PollOptionKey | null;
      return saved && ['excelente', 'muito_bom', 'inovador', 'quero_contratar'].includes(saved)
        ? saved
        : null;
    } catch {
      return null;
    }
  });
  const [pollLoading, setPollLoading] = useState(true);
  const [pollSubmitting, setPollSubmitting] = useState(false);
  const [pollError, setPollError] = useState('');

  // Contact Form State
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderWhatsapp, setSenderWhatsapp] = useState('');
  const [projectTitle, setProjectTitle] = useState('Projeto personalizado sob medida');
  const [message, setMessage] = useState('');
  const [sendingContact, setSendingContact] = useState(false);
  const [contactError, setContactError] = useState('');
  const [contactSuccess, setContactSuccess] = useState(false);
  const [lastMailtoHref, setLastMailtoHref] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    let active = true;
    fetchPollCounts()
      .then((res) => {
        if (active) setCounts(res);
      })
      .catch(() => {
        // Ignore silent load fallback if offline
      })
      .finally(() => {
        if (active) setPollLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleVote = async (option: PollOptionKey) => {
    if (votedOption || pollSubmitting) return;
    setPollError('');
    setPollSubmitting(true);
    try {
      await submitPollVote(option);
      setVotedOption(option);
      setCounts((prev) => ({
        ...prev,
        [option]: prev[option] + 1,
        total: prev.total + 1,
      }));
      try {
        localStorage.setItem(POLL_STORAGE_KEY, option);
      } catch {
        // ignore storage errors
      }
    } catch {
      setPollError('Não foi possível registrar seu voto agora. Tente novamente.');
    } finally {
      setPollSubmitting(false);
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    setContactSuccess(false);

    const cleanName = senderName.trim();
    const cleanEmail = senderEmail.trim();
    const cleanWhatsapp = senderWhatsapp.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      setContactError('Por favor, informe seu nome.');
      return;
    }
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      setContactError('Por favor, informe um e-mail válido para retorno.');
      return;
    }
    if (cleanMessage.length < 5) {
      setContactError('Escreva uma mensagem explicando o que você procura.');
      return;
    }

    setSendingContact(true);
    try {
      await submitContactMessage({
        senderName: cleanName,
        senderEmail: cleanEmail,
        senderWhatsapp: cleanWhatsapp,
        projectTitle,
        message: cleanMessage,
      });

      const subject = `Contato Vitrine Projetos — ${projectTitle} (${cleanName})`;
      const bodyLines = [
        `Nome: ${cleanName}`,
        `E-mail: ${cleanEmail}`,
        cleanWhatsapp ? `WhatsApp: ${cleanWhatsapp}` : '',
        `Interesse: ${projectTitle}`,
        '',
        'Mensagem:',
        cleanMessage,
      ]
        .filter(Boolean)
        .join('\n');

      const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(bodyLines)}`;

      setLastMailtoHref(mailtoHref);
      setContactSuccess(true);
      setSenderName('');
      setSenderEmail('');
      setSenderWhatsapp('');
      setMessage('');

      // Trigger mail client smoothly without window.open popup blocking
      const anchor = document.createElement('a');
      anchor.href = mailtoHref;
      anchor.click();
    } catch {
      setContactError('Não foi possível registrar sua mensagem. Tente novamente.');
    } finally {
      setSendingContact(false);
    }
  };

  const whatsappQuickHref = `https://wa.me/${CHAT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Olá Raimundo Netto! Acabei de enviar uma mensagem pela vitrine sobre: ${projectTitle}.`
  )}`;

  return (
    <section
      id="enquete-contato"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch"
    >
      {/* Left: Visitor Poll */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-sm lg:col-span-5">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <BarChart3 className="h-4 w-4" />
              <span>Enquete dos Visitantes</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 [text-wrap:balance]">
              O que você achou dos projetos?
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-zinc-600">
              Vote na opção que melhor resume sua impressão ao conhecer nosso trabalho.
            </p>
          </div>

          <div className="space-y-2.5">
            {POLL_OPTIONS.map((opt) => {
              const count = counts[opt.key];
              const pct =
                counts.total > 0 ? Math.round((count / counts.total) * 100) : 0;
              const isSelected = votedOption === opt.key;
              const hasVoted = Boolean(votedOption);

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={hasVoted || pollSubmitting}
                  onClick={() => handleVote(opt.key)}
                  className={`relative w-full overflow-hidden rounded-xl border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50'
                      : hasVoted
                      ? 'border-zinc-200 bg-zinc-50'
                      : 'border-zinc-200 bg-zinc-50 hover:border-emerald-400 hover:bg-white'
                  }`}
                >
                  {hasVoted && (
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 bg-emerald-500/15 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  <div className="relative flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs sm:text-sm font-medium text-zinc-900">
                        {opt.label}
                      </p>
                      <p className="text-[11px] text-zinc-600">{opt.hint}</p>
                    </div>

                    {hasVoted ? (
                      <div className="flex items-center gap-1.5 shrink-0 font-mono text-xs tabular-nums">
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                        )}
                        <span className="font-semibold text-emerald-800">
                          {pct}%
                        </span>
                      </div>
                    ) : (
                      <span className="shrink-0 text-[11px] font-medium text-emerald-700">
                        Votar
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {pollError && <p className="text-xs font-medium text-rose-600">{pollError}</p>}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200 pt-3.5 text-xs text-zinc-600">
          <span>
            {votedOption
              ? 'Obrigado pelo seu voto!'
              : 'Escolha uma opção para ver o resultado'}
          </span>
          <span className="font-mono tabular-nums text-zinc-800">
            {pollLoading ? '...' : `${counts.total} ${counts.total === 1 ? 'voto' : 'votos'}`}
          </span>
        </div>
      </div>

      {/* Right: Contact Form -> nettoraimundo962@gmail.com */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-sm lg:col-span-7">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
              <Mail className="h-4 w-4" />
              <span>Formulário de Contato Direto</span>
            </span>

            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-700 transition-colors hover:text-emerald-700"
              title="Copiar e-mail de contato"
            >
              {copiedEmail ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">E-mail copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-zinc-400" />
                  <span>{CONTACT_EMAIL}</span>
                </>
              )}
            </button>
          </div>

          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 [text-wrap:balance]">
            Envie sua mensagem para {CONTACT_EMAIL}
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-zinc-600">
            Preencha os dados abaixo para registrar seu contato e abrir o envio direto para
            nosso e-mail oficial.
          </p>
        </div>

        <form onSubmit={handleContactSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Seu nome
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Ex: João Silva"
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Seu e-mail
              </label>
              <input
                type="email"
                required
                maxLength={120}
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                WhatsApp para retorno (opcional)
              </label>
              <input
                type="tel"
                maxLength={30}
                value={senderWhatsapp}
                onChange={(e) => setSenderWhatsapp(e.target.value)}
                placeholder="(96) 99999-9999"
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Projeto de interesse
              </label>
              <select
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              >
                <option value="Projeto personalizado sob medida">
                  Projeto personalizado sob medida
                </option>
                {visibleProjects.map((proj) => (
                  <option key={`contact-opt-${proj.id}`} value={proj.title}>
                    {proj.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Sua mensagem
            </label>
            <textarea
              required
              rows={3}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Conte o que achou dos projetos ou como podemos construir algo para você..."
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          {contactError && (
            <p className="text-xs font-medium text-rose-600">{contactError}</p>
          )}

          {contactSuccess && (
            <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <p className="font-medium">
                Mensagem salva no sistema e preparada para envio ao e-mail {CONTACT_EMAIL}.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {lastMailtoHref && (
                  <a
                    href={lastMailtoHref}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Abrir no app de E-mail</span>
                  </a>
                )}
                <a
                  href={whatsappQuickHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-medium text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Enviar também no WhatsApp</span>
                </a>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-zinc-500">
              Destino: <strong className="font-mono text-zinc-800">{CONTACT_EMAIL}</strong>
            </span>

            <button
              type="submit"
              disabled={sendingContact}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>{sendingContact ? 'Enviando...' : 'Enviar para o E-mail'}</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
