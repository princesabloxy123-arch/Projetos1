import type { PortfolioConfig, ProjectItem } from './types';

export const ADMIN_EMAIL = 'pricianeoliveira85@gmail.com';

export const OFFICIAL_SHOWCASE_PROJECTS: ProjectItem[] = [
  {
    id: 'proj-jhon-official',
    title: 'Jhon — Éter Robótico 3D',
    url: 'https://jhon-kzc5.vercel.app/',
    side: 'both',
    category: 'Holografia 3D & IA',
    description:
      'Rosto robótico holográfico em 3D com criação instantânea de sites por voz ou texto, busca web e GPS.',
    thumbnailUrl: '/src/assets/images/screen_jhon.jpg',
    previewMode: 'poster',
    visible: true,
    order: 1,
  },
  {
    id: 'proj-blueback-official',
    title: 'Blueback Neural AI',
    url: 'https://bluback-rn-ia-5hb.vercel.app/',
    side: 'both',
    category: 'Inteligência Artificial',
    description:
      'Plataforma de IA com rede neural animada, Modo Básico e Avançado, terminal transparente e gestão.',
    thumbnailUrl: '/src/assets/images/screen_blueback.jpg',
    previewMode: 'poster',
    visible: true,
    order: 2,
  },
  {
    id: 'proj-api-official',
    title: 'Hismiler AI Mesh (API)',
    url: 'https://depapi-indol.vercel.app/',
    side: 'both',
    category: 'Central de API & Áudio',
    description:
      'Central de API fixa, gerador de chaves, backup gratuito de IAs, 1.080 estruturas de áudio e GPS.',
    thumbnailUrl: '/src/assets/images/screen_depapi.jpg',
    previewMode: 'poster',
    visible: true,
    order: 3,
  },
  {
    id: 'proj-conae-official',
    title: 'CONAE Convenção & Banco',
    url: 'https://conae-alpha.vercel.app/',
    side: 'both',
    category: 'Portal & Finanças VIP',
    description:
      'Cursos de Capelania e Teologia, Criptomoeda CNEC, Cartão Virtual, PIX, P2P, Clubes VIP e Painel Executivo.',
    thumbnailUrl: '/src/assets/images/screen_conae.jpg',
    previewMode: 'poster',
    visible: true,
    order: 4,
  },
  {
    id: 'proj-ramon-official',
    title: 'Ramon Pablo K9',
    url: 'https://ramonnet-2i8b.vercel.app/',
    side: 'both',
    category: 'Adestramento K9',
    description:
      'Plataforma tática do treinador Ramon Pablo (BOPE) com galeria de raças, pacotes e avaliação domiciliar.',
    thumbnailUrl: '/src/assets/images/screen_ramon.jpg',
    previewMode: 'poster',
    visible: true,
    order: 5,
  },
  {
    id: 'proj-news-official',
    title: 'Portal News AP',
    url: 'https://news-3qzm.vercel.app/',
    side: 'both',
    category: 'Cine VIP & Globo 3D',
    description:
      'Catálogo com 500+ filmes, Globo 3D de bolsas e criptos, Robô Loteria Caixa IA e robôs automatizados.',
    thumbnailUrl: '/src/assets/images/screen_news.jpg',
    previewMode: 'poster',
    visible: true,
    order: 6,
  },
  {
    id: 'proj-broker-official',
    title: 'RN Home Broker 3',
    url: 'https://home-broker-pied.vercel.app/',
    side: 'both',
    category: 'Mesa Forex & Robô',
    description:
      'Plataforma Forex integrada à Deriv com login em banco de dados, sessão degustação e agente modular.',
    thumbnailUrl: '/src/assets/images/screen_broker.jpg',
    previewMode: 'poster',
    visible: true,
    order: 7,
  },
  {
    id: 'proj-sentinela-official',
    title: 'SentinelaWeb Segurança 3D',
    url: 'https://sentinela-e6a41.web.app/',
    side: 'both',
    category: 'Cibersegurança 3D',
    description:
      'Monitoramento de sites e celulares com globo 3D de ameaças, portas abertas, alertas WhatsApp e scripts.',
    thumbnailUrl: '/src/assets/images/screen_sentinela.jpg',
    previewMode: 'poster',
    visible: true,
    order: 8,
  },
  {
    id: 'proj-netgerador-official',
    title: 'Nexus Hydrogen Multi-IA',
    url: 'https://netgerador.vercel.app/',
    side: 'both',
    category: '1.020 IAs & Tokens',
    description:
      'Plataforma com 12 estruturas e 1.020 IAs, gerador de tokens, rotação anti-cota e monitoramento ao vivo.',
    thumbnailUrl: '/src/assets/images/screen_netgerador.jpg',
    previewMode: 'poster',
    visible: true,
    order: 9,
  },
  {
    id: 'proj-samuel-official',
    title: 'Dr. Samuel Mascarenha',
    url: 'https://samuel-52840.web.app/',
    side: 'both',
    category: 'Advocacia & Commodities',
    description:
      'Defesa em consignados, orientação jurídica, cotações Ouro/Dólar ao vivo e mesa privada de contratos.',
    thumbnailUrl: '/src/assets/images/screen_samuel.jpg',
    previewMode: 'poster',
    visible: true,
    order: 10,
  },
  {
    id: 'proj-vitrine-official',
    title: 'Projetos Raimundo Netto',
    url: 'https://projetos-b9b0d.web.app/',
    side: 'both',
    category: 'Vitrine Principal',
    description:
      'Portal oficial reunindo todos os sistemas, book de apresentações, flash cinema, enquete e atendimento.',
    thumbnailUrl: '/src/assets/images/screen_projetos.jpg',
    previewMode: 'poster',
    visible: true,
    order: 11,
  },
];

export const DEFAULT_PORTFOLIO_CONFIG: PortfolioConfig = {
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
  whatsappNumber: '5596981154517',
  whatsappDisplay: '(96) 98115-4517',
  whatsappMessage:
    'Olá! Vi seus projetos na vitrine e gostei muito do trabalho. Gostaria de conversar sobre um serviço!',
  whatsappCtaLabel: 'Falar no WhatsApp',
  projects: OFFICIAL_SHOWCASE_PROJECTS,
};

function normalizeHostKey(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

export function enrichAndMergeShowcaseProjects(remoteProjects: ProjectItem[]): ProjectItem[] {
  const officialByHost = new Map<string, ProjectItem>();
  for (const off of OFFICIAL_SHOWCASE_PROJECTS) {
    officialByHost.set(normalizeHostKey(off.url), off);
  }

  const seenHosts = new Set<string>();
  const enriched = remoteProjects.map((proj) => {
    const key = normalizeHostKey(proj.url);
    seenHosts.add(key);
    const official = officialByHost.get(key);
    if (!official) return proj;

    const hasExistingThumb = Boolean(proj.thumbnailUrl.trim());
    return {
      ...proj,
      description: proj.description.trim() ? proj.description : official.description,
      thumbnailUrl: hasExistingThumb ? proj.thumbnailUrl : official.thumbnailUrl,
      previewMode: hasExistingThumb ? proj.previewMode : 'poster',
      category:
        proj.category && proj.category !== 'Web App' ? proj.category : official.category,
    };
  });

  const maxOrder = enriched.reduce((max, item) => Math.max(max, item.order), 0);
  let nextOrder = maxOrder + 1;

  for (const off of OFFICIAL_SHOWCASE_PROJECTS) {
    const key = normalizeHostKey(off.url);
    if (!seenHosts.has(key)) {
      seenHosts.add(key);
      enriched.push({
        ...off,
        order: nextOrder,
      });
      nextOrder += 1;
    }
  }

  return enriched.sort((a, b) => a.order - b.order);
}

