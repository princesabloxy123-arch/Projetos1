import {
  ExternalLink,
  MessageCircle,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CHAT_WHATSAPP_DISPLAY,
  CHAT_WHATSAPP_NUMBER,
  resolveProjectBookEntry,
} from '../data/projectBookData';
import type { ProjectItem } from '../types';
import { ChatFloatingProjectMini } from './ChatFloatingProjectMini';

interface ClientChatWidgetProps {
  projects: ProjectItem[];
  preselectedProject?: string | null;
  openSignal?: number;
  viewerPaused?: boolean;
  onExpandProject?: (project: ProjectItem) => void;
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
}

type ChatStep = 'ask_name' | 'ask_project' | 'ask_goal' | 'ready';

export const ClientChatWidget: React.FC<ClientChatWidgetProps> = ({
  projects,
  preselectedProject,
  openSignal = 0,
  viewerPaused = false,
  onExpandProject,
}) => {
  const visibleProjects = useMemo(
    () => projects.filter((p) => p.visible).sort((a, b) => a.order - b.order),
    [projects]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<ChatStep>('ask_name');
  const [clientName, setClientName] = useState('');
  const [chosenProject, setChosenProject] = useState('');
  const [clientGoal, setClientGoal] = useState('');
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      sender: 'bot',
      text: 'Olá! Seja bem-vindo aos Projetos Raimundo Netto. Para começarmos seu atendimento e depois direcionar tudo certinho para o WhatsApp, qual é o seu nome?',
    },
  ]);

  const listEndRef = useRef<HTMLDivElement>(null);

  const resetChat = (projectPrefill?: string) => {
    setClientName('');
    setClientGoal('');
    setInputText('');
    if (projectPrefill) {
      setChosenProject(projectPrefill);
      setStep('ask_name');
      setMessages([
        {
          id: `prefill-${Date.now()}`,
          sender: 'bot',
          text: `Que ótimo interesse no projeto "${projectPrefill}"! Qual é o seu nome para prepararmos seu atendimento para o WhatsApp?`,
        },
      ]);
    } else {
      setChosenProject('');
      setStep('ask_name');
      setMessages([
        {
          id: `reset-${Date.now()}`,
          sender: 'bot',
          text: 'Olá! Seja bem-vindo aos Projetos Raimundo Netto. Qual é o seu nome?',
        },
      ]);
    }
  };

  useEffect(() => {
    if (openSignal > 0) {
      setIsOpen(true);
      if (preselectedProject) {
        resetChat(preselectedProject);
      }
    }
  }, [openSignal, preselectedProject]);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const pushUserAndReply = (userText: string) => {
    const clean = userText.trim();
    if (!clean) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random()}`,
      sender: 'user',
      text: clean,
    };

    if (step === 'ask_name') {
      setClientName(clean);
      if (chosenProject) {
        const matched = visibleProjects.find(
          (p) => p.title.toLowerCase() === chosenProject.toLowerCase()
        );
        const bookInfo = matched ? resolveProjectBookEntry(matched) : null;
        const opp = bookInfo?.opportunities[0] || 'personalização completa para o seu negócio';
        setStep('ask_goal');
        setMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: `b-${Date.now()}`,
            sender: 'bot',
            text: `Prazer, ${clean}! No projeto ${chosenProject}, um grande destaque é: ${opp} O que você gostaria de fazer ou adaptar para o seu caso?`,
          },
        ]);
      } else {
        setStep('ask_project');
        setMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: `b-${Date.now()}`,
            sender: 'bot',
            text: `Prazer, ${clean}! Qual dos nossos projetos chamou mais sua atenção ou você precisa de algo sob medida?`,
          },
        ]);
      }
      return;
    }

    if (step === 'ask_project') {
      setChosenProject(clean);
      const matched = visibleProjects.find(
        (p) =>
          p.title.toLowerCase().includes(clean.toLowerCase()) ||
          clean.toLowerCase().includes(p.title.toLowerCase())
      );
      const bookInfo = matched ? resolveProjectBookEntry(matched) : null;
      const highlightText = bookInfo
        ? `Excelente escolha! ${bookInfo.highlights[0]}`
        : `Perfeito! Podemos desenvolver exatamente dentro dessa necessidade.`;

      setStep('ask_goal');
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: `${highlightText} Agora me conte: qual objetivo você quer alcançar ou qual função não pode faltar no seu projeto?`,
        },
      ]);
      return;
    }

    if (step === 'ask_goal') {
      setClientGoal(clean);
      setStep('ready');
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: `Perfeito, ${clientName || 'visitante'}! Já reuni tudo sobre "${
            chosenProject || 'seu projeto'
          }" e seu objetivo. Clique no botão verde abaixo para finalizar e falar direto no WhatsApp ${CHAT_WHATSAPP_DISPLAY} com Raimundo Netto!`,
        },
      ]);
      return;
    }

    // Extra notes while ready
    setClientGoal((prev) => (prev ? `${prev} | ${clean}` : clean));
    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: `b-${Date.now()}`,
        sender: 'bot',
        text: `Anotado na sua mensagem! Quando quiser, clique no botão abaixo para abrir o WhatsApp ${CHAT_WHATSAPP_DISPLAY}.`,
      },
    ]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputText;
    setInputText('');
    pushUserAndReply(text);
  };

  const whatsappSummary = [
    'Olá Raimundo Netto! Vim pelo chat da sua vitrine de projetos.',
    clientName ? `Nome: ${clientName}` : '',
    chosenProject ? `Projeto / Interesse: ${chosenProject}` : '',
    clientGoal ? `O que preciso: ${clientGoal}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappHref = `https://wa.me/${CHAT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    whatsappSummary
  )}`;

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      <ChatFloatingProjectMini
        projects={projects}
        viewerPaused={viewerPaused}
        onExpandProject={onExpandProject}
      />

      {isOpen && (
        <div
          role="dialog"
          aria-label="Atendimento ao cliente"
          className="flex h-[460px] max-h-[calc(100vh-13rem)] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-4 py-3">
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-zinc-900 truncate">
                Atendimento Direto
              </p>
              <p className="text-[11px] text-emerald-700 truncate">
                Finaliza direto no WhatsApp {CHAT_WHATSAPP_DISPLAY}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => resetChat()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:text-zinc-900"
                title="Reiniciar conversa"
                aria-label="Reiniciar conversa"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:text-zinc-900"
                title="Fechar chat"
                aria-label="Fechar chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-white p-4 text-xs">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.sender === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-zinc-200 bg-zinc-50 text-zinc-800'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {/* Quick project choices during step 2 */}
            {step === 'ask_project' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {visibleProjects.map((proj) => (
                  <button
                    key={`chat-proj-${proj.id}`}
                    type="button"
                    onClick={() => pushUserAndReply(proj.title)}
                    className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800 transition-colors hover:border-emerald-600 hover:bg-emerald-600 hover:text-white"
                  >
                    {proj.title}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => pushUserAndReply('Projeto personalizado sob medida')}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:border-zinc-400 hover:text-zinc-950"
                >
                  Projeto sob medida
                </button>
              </div>
            )}

            {/* Quick goal choices during step 3 */}
            {step === 'ask_goal' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  'Quero um sistema parecido para minha empresa',
                  'Quero saber valores e prazo',
                  'Quero tirar dúvidas técnicas',
                ].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => pushUserAndReply(quick)}
                    className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:border-emerald-400 hover:text-zinc-950"
                  >
                    {quick}
                  </button>
                ))}
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* WhatsApp Redirect Finalize CTA */}
          <div className="border-t border-zinc-200 bg-zinc-50 px-3 py-2.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex w-full items-center justify-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                step === 'ready'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white'
              }`}
            >
              <MessageCircle className="h-4 w-4" />
              <span>Finalizar e ir para o WhatsApp</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-zinc-200 bg-white p-2.5"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                step === 'ask_name'
                  ? 'Digite seu nome...'
                  : step === 'ask_project'
                  ? 'Digite ou escolha o projeto...'
                  : 'Digite sua mensagem...'
              }
              className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white transition-colors hover:bg-zinc-800"
              aria-label="Enviar mensagem no chat"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Compact Single-Line Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-600 px-4 text-xs font-semibold text-white shadow-xl transition-transform hover:scale-[1.02] hover:bg-emerald-500 whitespace-nowrap shrink-0"
        aria-expanded={isOpen}
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        <span>{isOpen ? 'Minimizar chat' : 'Conversar no Chat'}</span>
      </button>
    </div>
  );
};
