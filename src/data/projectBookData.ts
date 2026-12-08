import type { ProjectItem, ProjectReview } from '../types';
import { getDisplayHost } from '../utils/video';

export const CONTACT_EMAIL = 'nettoraimundo962@gmail.com';
export const CHAT_WHATSAPP_NUMBER = '5596981154517';
export const CHAT_WHATSAPP_DISPLAY = '(96) 98115-4517';

export type CinemaScoreMood =
  | 'sci-fi-suspense'
  | 'cyber-thriller'
  | 'epic-prestige'
  | 'high-stakes'
  | 'tactical-action';

export interface ProjectBookEntry {
  key: string;
  subtitle: string;
  image: string;
  artworkImage?: string;
  imageCaption: string;
  summary: string;
  highlights: string[];
  steps: string[];
  opportunities: string[];
  cinemaMood: CinemaScoreMood;
  cinemaTrackTitle: string;
  flashTagline: string;
}

export const BRAZIL_STATES: ReadonlyArray<{ uf: string; name: string }> = [
  { uf: 'AC', name: 'Acre' },
  { uf: 'AL', name: 'Alagoas' },
  { uf: 'AP', name: 'Amapá' },
  { uf: 'AM', name: 'Amazonas' },
  { uf: 'BA', name: 'Bahia' },
  { uf: 'CE', name: 'Ceará' },
  { uf: 'DF', name: 'Distrito Federal' },
  { uf: 'ES', name: 'Espírito Santo' },
  { uf: 'GO', name: 'Goiás' },
  { uf: 'MA', name: 'Maranhão' },
  { uf: 'MT', name: 'Mato Grosso' },
  { uf: 'MS', name: 'Mato Grosso do Sul' },
  { uf: 'MG', name: 'Minas Gerais' },
  { uf: 'PA', name: 'Pará' },
  { uf: 'PB', name: 'Paraíba' },
  { uf: 'PR', name: 'Paraná' },
  { uf: 'PE', name: 'Pernambuco' },
  { uf: 'PI', name: 'Piauí' },
  { uf: 'RJ', name: 'Rio de Janeiro' },
  { uf: 'RN', name: 'Rio Grande do Norte' },
  { uf: 'RS', name: 'Rio Grande do Sul' },
  { uf: 'RO', name: 'Rondônia' },
  { uf: 'RR', name: 'Roraima' },
  { uf: 'SC', name: 'Santa Catarina' },
  { uf: 'SP', name: 'São Paulo' },
  { uf: 'SE', name: 'Sergipe' },
  { uf: 'TO', name: 'Tocantins' },
];

export const FEATURED_BRAZIL_REVIEWS: ProjectReview[] = [
  {
    id: 'seed-ap-1',
    authorName: 'Carlos Eduardo Mendonça',
    state: 'AP',
    city: 'Macapá',
    projectTitle: 'Conae',
    rating: 5,
    comment:
      'Plataforma completa e muito bem estruturada. Reunir cursos, área de membros e ferramentas financeiras em um único ambiente facilitou demais o trabalho.',
    visible: true,
    createdAtLabel: 'Destaque estadual',
  },
  {
    id: 'seed-sp-2',
    authorName: 'Fernanda Vasconcelos',
    state: 'SP',
    city: 'São Paulo',
    projectTitle: 'SentinelaWeb',
    rating: 5,
    comment:
      'O mapa 3D de ameaças com análise de portas abertas e alertas direto no WhatsApp transmite nível profissional raro de ver na web.',
    visible: true,
    createdAtLabel: 'Destaque estadual',
  },
  {
    id: 'seed-rj-3',
    authorName: 'Marcelo Tavares',
    state: 'RJ',
    city: 'Niterói',
    projectTitle: 'Ramon',
    rating: 5,
    comment:
      'Excelente organização para captar clientes: mostra a autoridade do treinador, separa os pacotes por raça e já agenda a visita direto.',
    visible: true,
    createdAtLabel: 'Destaque estadual',
  },
  {
    id: 'seed-mg-4',
    authorName: 'Juliana Ribeiro',
    state: 'MG',
    city: 'Belo Horizonte',
    projectTitle: 'Jhon',
    rating: 5,
    comment:
      'A holografia cósmica em 3D no centro da tela com criação de sites por voz ou texto impressiona qualquer visitante logo de cara.',
    visible: true,
    createdAtLabel: 'Destaque estadual',
  },
  {
    id: 'seed-ba-5',
    authorName: 'Rafael Santana',
    state: 'BA',
    city: 'Salvador',
    projectTitle: 'Nexus Hydrogen',
    rating: 5,
    comment:
      'Ter 1.020 IAs organizadas em 12 estruturas com gerador automático de tokens e rotação de cotas resolve um problema gigantesco de escala.',
    visible: true,
    createdAtLabel: 'Destaque estadual',
  },
  {
    id: 'seed-pr-6',
    authorName: 'Thiago Nogueira',
    state: 'PR',
    city: 'Curitiba',
    projectTitle: 'Samuel Mascarenha',
    rating: 5,
    comment:
      'Layout jurídico executivo de altíssimo nível, com defesa em consignados, mesa privada de commodities e atendimento imediato.',
    visible: true,
    createdAtLabel: 'Destaque estadual',
  },
];

const CURATED_BOOKS: Record<string, ProjectBookEntry> = {
  jhon: {
    key: 'jhon',
    subtitle: 'Éter Robótico · Holografia Cósmica 3D & Criação por Voz',
    image: '/src/assets/images/screen_jhon.jpg',
    artworkImage: '/src/assets/images/book_jhon_eter3d_1796740446045.jpg',
    imageCaption:
      'Tela real do Éter Robótico com núcleo holográfico 3D orbital, busca web/GPS e criação instantânea de sites por voz ou texto.',
    summary:
      'Experiência futurista em 3D no navegador que une um rosto robótico holográfico interativo a comandos de criação de sites, pesquisa na web e busca por GPS.',
    highlights: [
      'Núcleo holográfico 3D centralizado com órbitas estelares e resposta visual em tempo real.',
      'Modo de criação rápida de sites e painéis por comando de voz ou texto direto na tela.',
      'Pesquisa inteligente na web e busca ao vivo por GPS, endereço ou CEP integrados.',
    ],
    steps: [
      'Passo 1: O visitante entra e interage imediatamente com o rosto holográfico 3D no universo orbital.',
      'Passo 2: Escolhe entre gerar um site/painel na hora, pesquisar tendências ou abrir a busca por GPS.',
      'Passo 3: Visualiza resultados instantâneos com áudio, vídeo e atalhos de ação em um só ambiente.',
    ],
    opportunities: [
      'Recepção digital futurista para marcas, lançamentos, feiras de tecnologia e eventos ao vivo.',
      'Assistente interativo com presença 3D para atendimento comercial e demonstrações de inovação.',
      'Base ideal para vender experiências premium e plataformas de criação rápida sob medida.',
    ],
    cinemaMood: 'sci-fi-suspense',
    cinemaTrackTitle: 'Horizonte Orbital · Suspense Sci-Fi',
    flashTagline: 'Inteligência holográfica 3D que cria e pesquisa ao vivo diante dos seus olhos.',
  },
  blueback: {
    key: 'blueback',
    subtitle: 'Blubeck Neural AI · Rede Neural & Terminal de Diagnóstico',
    image: '/src/assets/images/screen_blueback.jpg',
    artworkImage: '/src/assets/images/book_blueback_ai_1796740445990.jpg',
    imageCaption:
      'Captura oficial do Blubeck Neural AI mostrando os modos Básico e Avançado, banco de IAs e terminal inteligente.',
    summary:
      'Plataforma de inteligência artificial desenvolvida para entregar atendimento em chat, geração de imagens, vídeos, artes e modos avançados com diagnóstico transparente.',
    highlights: [
      'Alternância limpa entre Modo Básico (chat, foto, vídeo, artes e links) e Modo Avançado.',
      'Rede neural visual acompanhada por terminal de diagnóstico transparente e controle administrativo.',
      'Banco integrado de inteligências e biblioteca ampla de rotinas e terapias especializadas.',
    ],
    steps: [
      'Passo 1: O visitante escolhe o Modo Básico para uso imediato ou entra no Modo Avançado.',
      'Passo 2: Envia solicitações de texto, artes, edição, fotos ou links pelo chat neural.',
      'Passo 3: O administrador acompanha diagnósticos, acessos e fluxos pelo painel de gestão.',
    ],
    opportunities: [
      'Venda de assinaturas SaaS de estúdio criativo e atendimento com inteligência artificial.',
      'Implantação personalizada para consultorias, agências de marketing e criadores digitais.',
      'Licenciamento da interface como plataforma própria com controle de usuários.',
    ],
    cinemaMood: 'sci-fi-suspense',
    cinemaTrackTitle: 'Pulso Neural · Tensão Tecnológica',
    flashTagline: 'Rede neural viva com criação multimídia e painel administrativo transparente.',
  },
  api: {
    key: 'api',
    subtitle: 'Hismiler AI Mesh · Malha Central de APIs, Áudio & GPS',
    image: '/src/assets/images/screen_depapi.jpg',
    artworkImage: '/src/assets/images/book_api_hismiler_1796740445682.jpg',
    imageCaption:
      'Tela oficial do Hismiler AI Mesh com acesso protegido no servidor e controle da malha gratuita de APIs em tempo real.',
    summary:
      'Central de API fixa com autenticação segura por hash no servidor, gerador de chaves próprias, backup automático de IAs, 1.080 estruturas de áudio e GPS.',
    highlights: [
      'Chaves de API e credenciais protegidas no servidor sem exposição no navegador do visitante.',
      'Backup automático entre múltiplas inteligências e 1.080 estruturas prontas de áudio.',
      'Pesquisa web real, integração GPS Google e monitoramento contínuo de disponibilidade.',
    ],
    steps: [
      'Passo 1: O administrador desbloqueia o painel seguro para controlar chaves e endpoints.',
      'Passo 2: Gera ou distribui tokens fixos ligando IA, áudio, pesquisa real e localização.',
      'Passo 3: Monitora requisições em tempo real com redundância automática sem quedas.',
    ],
    opportunities: [
      'Comercialização de acesso à API para desenvolvedores, agências e automações externas.',
      'Motor central econômico para alimentar múltiplos sites, robôs e aplicativos da empresa.',
      'Infraestrutura escalável sem depender de um único provedor de IA.',
    ],
    cinemaMood: 'cyber-thriller',
    cinemaTrackTitle: 'Código Central · Thriller Cibernético',
    flashTagline: 'O cérebro invisível que conecta chaves, áudio, GPS e inteligências sem parar.',
  },
  conae: {
    key: 'conae',
    subtitle: 'CONAE Convenção & Banco · Cursos, CNEC & Clube VIP',
    image: '/src/assets/images/screen_conae.jpg',
    artworkImage: '/src/assets/images/book_conae_ecossistema_1796740445385.jpg',
    imageCaption:
      'Tela real da plataforma CONAE com cursos, moeda CNEC, viagens, rede VIP e painel executivo bilíngue.',
    summary:
      'Portal global multifuncional que reúne Convenção Mundial, cursos de Capelania e Teologia, moeda digital CNEC, banco de investimento, hotéis VIP e painel executivo.',
    highlights: [
      'Portal bilíngue (PT/EN) completo com cursos oficiais, web rádio e cadastro de afiliados.',
      'Área financeira integrada com moeda CNEC, cartão virtual, PIX Banco Inter e P2P.',
      'Benefícios VIP com passagens aéreas, rede de hotéis e painel executivo da presidência.',
    ],
    steps: [
      'Passo 1: O visitante ou membro explora os cursos de formação, benefícios VIP e painel financeiro.',
      'Passo 2: Realiza cadastro como afiliado ou acessa a degustação e módulos exclusivos.',
      'Passo 3: A liderança gerencia acionistas, cursos e movimentações no painel executivo.',
    ],
    opportunities: [
      'Expansão nacional e internacional de matrículas, convenções e redes de afiliados.',
      'Monetização combinada entre educação online, clube de benefícios e serviços digitais.',
      'Modelo completo pronto para grandes instituições, igrejas, conselhos e associações.',
    ],
    cinemaMood: 'epic-prestige',
    cinemaTrackTitle: 'Aliança Global · Trilha Épica Orquestral',
    flashTagline: 'Educação, benefícios VIP e ecossistema financeiro reunidos em escala mundial.',
  },
  ramon: {
    key: 'ramon',
    subtitle: 'Ramon Pablo K9 · Adestramento Tático & Comportamental',
    image: '/src/assets/images/screen_ramon.jpg',
    artworkImage: '/src/assets/images/book_ramon_k9_1796740446783.jpg',
    imageCaption:
      'Tela real do Ramon Pablo K9 destacando obediência tática BOPE, galeria de raças, certificados e avaliação no lar.',
    summary:
      'Plataforma de alta conversão para serviços presenciais K9, unindo a autoridade do treinador Ramon Pablo (BOPE) ao cadastro por raça e agendamento de visita domiciliar.',
    highlights: [
      'Posicionamento imediato de autoridade tática com certificado oficial em cada treinamento.',
      'Galeria separada por pequeno, médio e grande porte para orientar cada perfil de tutor.',
      'Agendamento direto de avaliação no lar com rotinas enviadas e feed real de treinos.',
    ],
    steps: [
      'Passo 1: O tutor visualiza treinos de obediência tática, guarda e controle de impulso.',
      'Passo 2: Seleciona o porte e a raça do cão para conhecer o pacote adequado.',
      'Passo 3: Preenche o cadastro e solicita avaliação domiciliar com poucos cliques.',
    ],
    opportunities: [
      'Conversão imediata de clientes locais de alto valor para serviços especializados K9.',
      'Triagem automatizada por raça e comportamento antes mesmo da primeira visita.',
      'Template replicável para clínicas, adestradores e profissionais de serviços presenciais.',
    ],
    cinemaMood: 'tactical-action',
    cinemaTrackTitle: 'Disciplina Tática · Ação Cinematográfica',
    flashTagline: 'Autoridade real em campo convertida em agendamentos diretos todos os dias.',
  },
  news: {
    key: 'news',
    subtitle: 'Portal News AP · Cine VIP 500+, Globo 3D & Robôs IA',
    image: '/src/assets/images/screen_news.jpg',
    imageCaption:
      'Captura real do Portal News AP com globo financeiro 3D ao vivo, catálogo de 500+ filmes, visualizador de loterias e robôs IA.',
    summary:
      'Hub multifuncional de entretenimento e dados em tempo real com catálogo de mais de 500 filmes, globo 3D de bolsas e criptomoedas, analisador de loterias e robô de tráfego.',
    highlights: [
      'Globo 3D interativo ranqueando bolsas mundiais, ações em alta e criptomoedas ao vivo.',
      'Catálogo Cine VIP com mais de 500 filmes e pacotes promocionais com contador dinâmico.',
      'Visualizador oficial de concursos com análise Fibonacci e painel integrado de robôs IA.',
    ],
    steps: [
      'Passo 1: O visitante explora o globo 3D de investimentos ou navega pelo catálogo Cine VIP.',
      'Passo 2: Testa os visualizadores estatísticos de loterias e rankings financeiros.',
      'Passo 3: Seleciona pacotes VIP ou acessa os robôs e ferramentas no painel exclusivo.',
    ],
    opportunities: [
      'Forte geração de receita recorrente com assinaturas VIP e pacotes digitais.',
      'Alta retenção de audiência ao unir entretenimento, finanças e ferramentas automatizadas.',
      'Estrutura pronta para campanhas de tráfego em massa e infoprodutos.',
    ],
    cinemaMood: 'high-stakes',
    cinemaTrackTitle: 'Sinal Relâmpago · Suspense & Mercado',
    flashTagline: 'Entretenimento VIP, globo financeiro 3D e automação inteligente em um só portal.',
  },
  broker: {
    key: 'broker',
    subtitle: 'RN Home Broker 3 · Mesa Forex Deriv & Agente Modular',
    image: '/src/assets/images/screen_broker.jpg',
    artworkImage: '/src/assets/images/book_broker_rn3_1796740447028.jpg',
    imageCaption:
      'Tela oficial do RN Home Broker 3 com autenticação Firebase, controle de sessão cronometrada e integração Forex Deriv.',
    summary:
      'Mesa operacional Forex integrada à Deriv com login de cliente no Firebase, controle de sessão em banco de dados, robô multi-estratégia e agente modular de IA.',
    highlights: [
      'Controle rigoroso de acesso com login Google/Firebase e temporizador de sessão degustação.',
      'Integração operacional com Deriv registrando entradas, saídas e resultados no banco de dados.',
      'Robô único versátil aliado a agentes modulares nomeados para apoio estratégico.',
    ],
    steps: [
      'Passo 1: O cliente entra com autenticação segura para liberar a sessão inicial cronometrada.',
      'Passo 2: Sincroniza suas configurações Forex e seleciona a estratégia do robô.',
      'Passo 3: Acompanha resultados em tempo real e solicita liberação completa com o administrador.',
    ],
    opportunities: [
      'Venda de licenças mensais com degustação automática de 2 horas para testar antes de assinar.',
      'Gestão profissional de alunos para mentorias de mercado financeiro e salas de operação.',
      'Controle total sobre quem acessa e renova a plataforma pelo banco de dados.',
    ],
    cinemaMood: 'high-stakes',
    cinemaTrackTitle: 'Mesa de Pregão · Tensão Financeira',
    flashTagline: 'Acesso controlado, integração Deriv e robô operacional com precisão cirúrgica.',
  },
  sentinela: {
    key: 'sentinela',
    subtitle: 'SentinelaWeb · Radar 3D de Segurança, Portas & Devices',
    image: '/src/assets/images/screen_sentinela.jpg',
    imageCaption:
      'Captura real do SentinelaWeb exibindo globo 3D de origens, varredura de sites/APIs, pareamento mobile e alertas no WhatsApp.',
    summary:
      'Plataforma de cibersegurança e monitoramento em tempo real para sites, APIs e aparelhos Android/iPhone/Mac com mapa 3D de ameaças, análise de portas e scripts de defesa.',
    highlights: [
      'Globo 3D exibindo país, servidor hospedado e níveis de risco (Crítico, Alto, Médio).',
      'Pareamento direto de celulares Android, iPhone ou Mac por link com alertas no WhatsApp.',
      'Auditoria de portas abertas, vulnerabilidades comuns e biblioteca de scripts prontos de proteção.',
    ],
    steps: [
      'Passo 1: O usuário digita a URL do site/API ou escolhe conectar seu dispositivo por link.',
      'Passo 2: Inicia a varredura e acompanha a geolocalização do servidor e ameaças no globo 3D.',
      'Passo 3: Recebe diagnóstico de portas, scripts de correção e notificações diretas no WhatsApp.',
    ],
    opportunities: [
      'Serviço essencial para empresas, e-commerces e desenvolvedores protegerem seus domínios.',
      'Planos corporativos de monitoramento contínuo com alertas automáticos por WhatsApp.',
      'Diferencial competitivo fortíssimo em consultorias de TI e segurança digital.',
    ],
    cinemaMood: 'cyber-thriller',
    cinemaTrackTitle: 'Radar Zero · Suspense Cibernético',
    flashTagline: 'Vigilância 3D em tempo real sobre sites, portas abertas e dispositivos conectados.',
  },
  netgerador: {
    key: 'netgerador',
    subtitle: 'Nexus Hydrogen · 12 Estruturas (1.020 IAs) & Tokens API',
    image: '/src/assets/images/screen_netgerador.jpg',
    imageCaption:
      'Tela oficial do Nexus Hydrogen com 1.020 IAs em 12 estruturas, endpoint permanente, rotação anti-cota e testador ao vivo.',
    summary:
      'Plataforma empresarial multi-IA conectada ao Gemini Hydrogen gratuito com 12 estruturas especializadas (1.020 inteligências), gerador automático de tokens e auditoria ao vivo.',
    highlights: [
      'Endpoint permanente único pronto para receber requisições externas com Bearer Token.',
      'Pool inteligente de rotação anti-cota para evitar esgotamento de limites (RPM).',
      'Relatórios por endpoint, conversa por voz integrada, robô assistente e testador em tempo real.',
    ],
    steps: [
      'Passo 1: O administrador emite um novo token de acesso no painel central do Nexus Hydrogen.',
      'Passo 2: Conecta aplicações externas ao endpoint fixo ou usa o Testador Ao Vivo na própria tela.',
      'Passo 3: Monitora consumo, plataformas conectadas e rotações anti-cota em tempo real.',
    ],
    opportunities: [
      'Venda de chaves de API gerenciadas para SaaS, agências e sistemas sob medida.',
      'Eliminação de gargalos de cota ao distribuir chamadas entre múltiplos motores e tokens.',
      'Central corporativa única para governar todas as IAs da empresa com auditoria completa.',
    ],
    cinemaMood: 'cyber-thriller',
    cinemaTrackTitle: 'Núcleo Hydrogen · Alta Frequência',
    flashTagline: '1.020 inteligências em 12 estruturas com rotação anti-cota e tokens em segundos.',
  },
  samuel: {
    key: 'samuel',
    subtitle: 'Dr. Samuel Mascarenha · Advocacia & Mesa de Commodities',
    image: '/src/assets/images/screen_samuel.jpg',
    imageCaption:
      'Tela oficial da plataforma Dr. Samuel Mascarenha com defesa bancária em consignados, cotações Ouro/Dólar ao vivo e mesa de contratos.',
    summary:
      'Plataforma jurídica e comercial de alto padrão reunindo defesa em empréstimos consignados, licença-maternidade, cadastro de advogados parceiros e mesa privada de commodities.',
    highlights: [
      'Painel ao vivo com cotações Ouro (Brasil e EUA), Prata, Bronze e Dólar para contratos.',
      'Fluxo jurídico claro de defesa bancária RMC/RCC, proteção à gestante e honorários transparentes OAB.',
      'Abertura digital de propostas de contrato, cadastro de negociantes e atendimento direto no WhatsApp.',
    ],
    steps: [
      'Passo 1: O cliente escolhe entre orientação jurídica (consignados/leis) ou Mesa Privada de Commodities.',
      'Passo 2: Consulta cotações ao vivo, regras legais e termos contratuais transparentes na tela.',
      'Passo 3: Preenche a proposta de contrato ou cadastro e envia direto para atendimento executivo.',
    ],
    opportunities: [
      'Captação qualificada de clientes de alto ticket em direito bancário e negócios empresariais.',
      'Rede nacional conectando Macapá, Belém, Brasília, Goiânia e advogados parceiros.',
      'Autoridade digital imediata unindo credibilidade jurídica e agilidade comercial.',
    ],
    cinemaMood: 'epic-prestige',
    cinemaTrackTitle: 'Selo Executivo · Trilha Institucional Nobre',
    flashTagline: 'Advocacia estratégica e mesa privada de contratos com padrão executivo nacional.',
  },
  projetos: {
    key: 'projetos',
    subtitle: 'Vitrine Studio · Portfólio Interativo Raimundo Netto',
    image: '/src/assets/images/screen_projetos.jpg',
    imageCaption:
      'Tela oficial da Vitrine Projetos Raimundo Netto reunindo miniaturas rápidas, book passo a passo, enquete e atendimento ao vivo.',
    summary:
      'Vitrine principal que centraliza todo o portfólio de sistemas em produção, com prévias instantâneas, book explicativo, enquete, avaliações estaduais e atendimento ao vivo.',
    highlights: [
      'Miniaturas no topo e na base sincronizadas com a vitrine central para navegação ágil com o dedo.',
      'Book completo com avaliação real de cada projeto, apresentação Flash Cinema e trilha sonora.',
      'Captação integrada por enquete, formulário direto para e-mail e chat ligado ao WhatsApp.',
    ],
    steps: [
      'Passo 1: O visitante desliza pelas miniaturas e visualiza qualquer projeto com um toque.',
      'Passo 2: Explora o Book passo a passo ou assiste ao Flash Cinema com música de suspense.',
      'Passo 3: Vota na enquete, deixa avaliação pelo seu estado e fecha negócio pelo chat ou WhatsApp.',
    ],
    opportunities: [
      'Cartão de visitas vivo que vende novos projetos 24 horas por dia com prova real funcionando.',
      'Painel administrativo protegido para adicionar até 100 projetos direto no Firebase.',
      'Modelo comercial perfeito para agências, desenvolvedores e estúdios digitais.',
    ],
    cinemaMood: 'epic-prestige',
    cinemaTrackTitle: 'Estúdio Principal · Abertura de Cinema',
    flashTagline: 'Todos os projetos em uma vitrine viva pronta para encantar e converter clientes.',
  },
};

export function resolveProjectBookEntry(project: ProjectItem): ProjectBookEntry {
  const haystack = `${project.title} ${project.url}`.toLowerCase();

  if (haystack.includes('jhon') || haystack.includes('eter')) {
    return CURATED_BOOKS.jhon;
  }
  if (haystack.includes('blueback') || haystack.includes('bluback')) {
    return CURATED_BOOKS.blueback;
  }
  if (haystack.includes('depapi') || haystack === 'api' || haystack.includes('hismiler')) {
    return CURATED_BOOKS.api;
  }
  if (haystack.includes('conae')) {
    return CURATED_BOOKS.conae;
  }
  if (haystack.includes('ramon')) {
    return CURATED_BOOKS.ramon;
  }
  if (haystack.includes('news-3qzm') || haystack.includes('news ap')) {
    return CURATED_BOOKS.news;
  }
  if (haystack.includes('broker')) {
    return CURATED_BOOKS.broker;
  }
  if (haystack.includes('sentinela')) {
    return CURATED_BOOKS.sentinela;
  }
  if (haystack.includes('netgerador') || haystack.includes('nexus hydrogen')) {
    return CURATED_BOOKS.netgerador;
  }
  if (haystack.includes('samuel')) {
    return CURATED_BOOKS.samuel;
  }
  if (haystack.includes('projetos-b9b0d') || haystack.includes('vitrine')) {
    return CURATED_BOOKS.projetos;
  }

  const host = getDisplayHost(project.url);
  return {
    key: project.id,
    subtitle: `${project.category || 'Projeto Web'} · ${host}`,
    image: project.thumbnailUrl || '/src/assets/images/screen_projetos.jpg',
    imageCaption: `Apresentação visual do projeto ${project.title} hospedado em ${host}.`,
    summary:
      project.description ||
      `Aplicação web interativa publicada em ${host}, projetada com foco em experiência direta do usuário e carregamento ágil.`,
    highlights: [
      'Interface moderna pronta para navegação direta em computador e celular.',
      `Publicação estável acessível online em ${host}.`,
      'Arquitetura preparada para evoluir com novas funções e integrações comerciais.',
    ],
    steps: [
      `Passo 1: Acesse a vitrine do projeto ${project.title} pelo link oficial.`,
      'Passo 2: Navegue pelos recursos principais e avalie o fluxo de experiência do visitante.',
      'Passo 3: Solicite personalização ou adaptação deste modelo para o seu negócio.',
    ],
    opportunities: [
      'Adaptação completa com a identidade visual e domínio da sua empresa.',
      'Integração com atendimento via WhatsApp, formulários e banco de dados na nuvem.',
      'Uso como vitrine comercial ou produto digital pronto para captar clientes.',
    ],
    cinemaMood: 'epic-prestige',
    cinemaTrackTitle: 'Tema Original · Trilha Cinematográfica',
    flashTagline: `Conheça os bastidores e as oportunidades do projeto ${project.title}.`,
  };
}
