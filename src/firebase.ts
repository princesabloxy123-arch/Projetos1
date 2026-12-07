import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { PortfolioConfig, ProjectItem } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const ADMIN_EMAIL = 'pricianeoliveira85@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const DEFAULT_PORTFOLIO_CONFIG: PortfolioConfig = {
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
  whatsappMessage:
    'Olá! Vi seus projetos na vitrine e gostei muito do trabalho. Gostaria de conversar sobre um serviço!',
  whatsappCtaLabel: 'Falar no WhatsApp',
  projects: [],
};

function sanitizeHttpUrl(raw: string, allowAssets = false): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (allowAssets && trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
    return '';
  } catch {
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed) && !trimmed.includes(':')) {
      try {
        return new URL(`https://${trimmed}`).toString().slice(0, 500);
      } catch {
        return '';
      }
    }
    return '';
  }
}

function sanitizeDocId(rawId: string, fallbackIndex: number): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `proj-${Date.now()}-${fallbackIndex}`;
}

export async function fetchPublicPortfolio(): Promise<PortfolioConfig> {
  let baseConfig = { ...DEFAULT_PORTFOLIO_CONFIG };
  const settingsPath = 'portfolio/main';

  try {
    const snap = await getDoc(doc(db, 'portfolio', 'main'));
    if (snap.exists()) {
      const data = snap.data();
      baseConfig = {
        ...baseConfig,
        brandName: typeof data.brandName === 'string' ? data.brandName : baseConfig.brandName,
        topKicker: typeof data.topKicker === 'string' ? data.topKicker : baseConfig.topKicker,
        topTitle: typeof data.topTitle === 'string' ? data.topTitle : baseConfig.topTitle,
        topDescription:
          typeof data.topDescription === 'string' ? data.topDescription : baseConfig.topDescription,
        videoUrl: typeof data.videoUrl === 'string' ? data.videoUrl : baseConfig.videoUrl,
        videoPoster:
          typeof data.videoPoster === 'string' ? data.videoPoster : baseConfig.videoPoster,
        videoTitle: typeof data.videoTitle === 'string' ? data.videoTitle : baseConfig.videoTitle,
        mirrorVideoOnSides:
          typeof data.mirrorVideoOnSides === 'boolean'
            ? data.mirrorVideoOnSides
            : baseConfig.mirrorVideoOnSides,
        bottomTitle:
          typeof data.bottomTitle === 'string' ? data.bottomTitle : baseConfig.bottomTitle,
        bottomDescription:
          typeof data.bottomDescription === 'string'
            ? data.bottomDescription
            : baseConfig.bottomDescription,
        whatsappNumber:
          typeof data.whatsappNumber === 'string'
            ? data.whatsappNumber
            : baseConfig.whatsappNumber,
        whatsappDisplay:
          typeof data.whatsappDisplay === 'string'
            ? data.whatsappDisplay
            : baseConfig.whatsappDisplay,
        whatsappMessage:
          typeof data.whatsappMessage === 'string'
            ? data.whatsappMessage
            : baseConfig.whatsappMessage,
        whatsappCtaLabel:
          typeof data.whatsappCtaLabel === 'string'
            ? data.whatsappCtaLabel
            : baseConfig.whatsappCtaLabel,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, settingsPath);
  }

  const projectsPath = 'projects';
  try {
    const q = query(collection(db, projectsPath), where('visible', '==', true), limit(40));
    const snap = await getDocs(q);
    const projects: ProjectItem[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: typeof data.title === 'string' ? data.title : 'Projeto',
          url: typeof data.url === 'string' ? data.url : 'https://example.com',
          side:
            data.side === 'left' || data.side === 'right' || data.side === 'both'
              ? data.side
              : 'both',
          category: typeof data.category === 'string' ? data.category : 'Web App',
          description: typeof data.description === 'string' ? data.description : '',
          thumbnailUrl: typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : '',
          previewMode: data.previewMode === 'poster' ? 'poster' : 'live',
          visible: Boolean(data.visible),
          order: typeof data.order === 'number' ? data.order : 1,
        } as ProjectItem;
      })
      .sort((a, b) => a.order - b.order);

    return {
      ...baseConfig,
      projects,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, projectsPath);
  }
}

export async function fetchAllProjectsForAdmin(): Promise<ProjectItem[]> {
  const projectsPath = 'projects';
  try {
    const q = query(collection(db, projectsPath), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: typeof data.title === 'string' ? data.title : 'Projeto',
          url: typeof data.url === 'string' ? data.url : 'https://example.com',
          side:
            data.side === 'left' || data.side === 'right' || data.side === 'both'
              ? data.side
              : 'both',
          category: typeof data.category === 'string' ? data.category : 'Web App',
          description: typeof data.description === 'string' ? data.description : '',
          thumbnailUrl: typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : '',
          previewMode: data.previewMode === 'poster' ? 'poster' : 'live',
          visible: typeof data.visible === 'boolean' ? data.visible : true,
          order: typeof data.order === 'number' ? data.order : 1,
        } as ProjectItem;
      })
      .sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, projectsPath);
  }
}

export async function savePortfolioToFirestore(
  nextConfig: PortfolioConfig,
  existingProjects: ProjectItem[]
): Promise<PortfolioConfig> {
  const digits = nextConfig.whatsappNumber.replace(/\D/g, '').slice(0, 15);
  const validDigits = digits.length >= 8 ? digits : DEFAULT_PORTFOLIO_CONFIG.whatsappNumber;

  const settingsPayload = {
    brandName: (nextConfig.brandName.trim() || 'Vitrine Studio').slice(0, 50),
    topKicker: nextConfig.topKicker.trim().slice(0, 60),
    topTitle: (nextConfig.topTitle.trim() || 'Meus Projetos').slice(0, 120),
    topDescription: nextConfig.topDescription.trim().slice(0, 600),
    videoUrl: sanitizeHttpUrl(nextConfig.videoUrl, false),
    videoPoster:
      sanitizeHttpUrl(nextConfig.videoPoster, true) || DEFAULT_PORTFOLIO_CONFIG.videoPoster,
    videoTitle: nextConfig.videoTitle.trim().slice(0, 120),
    mirrorVideoOnSides: Boolean(nextConfig.mirrorVideoOnSides),
    bottomTitle: nextConfig.bottomTitle.trim().slice(0, 120),
    bottomDescription: nextConfig.bottomDescription.trim().slice(0, 1000),
    whatsappNumber: validDigits,
    whatsappDisplay: (nextConfig.whatsappDisplay.trim() || '(96) 98115-3517').slice(0, 32),
    whatsappMessage: nextConfig.whatsappMessage.trim().slice(0, 300),
    whatsappCtaLabel: (nextConfig.whatsappCtaLabel.trim() || 'Falar no WhatsApp').slice(0, 40),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'portfolio', 'main'), settingsPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portfolio/main');
  }

  // Sync projects collection atomically using writeBatch, preserving createdAt for existing items
  try {
    const existingSnap = await getDocs(query(collection(db, 'projects'), limit(40)));
    const existingMeta = new Map<string, Timestamp>();
    existingSnap.docs.forEach((d) => {
      const cAt = d.data().createdAt as Timestamp | undefined;
      if (cAt) existingMeta.set(d.id, cAt);
    });

    const batch = writeBatch(db);
    const normalizedProjects: ProjectItem[] = nextConfig.projects.slice(0, 40).map((item, idx) => {
      const id = sanitizeDocId(item.id, idx);
      const url = sanitizeHttpUrl(item.url, false) || 'https://example.com';
      const thumbnailUrl = sanitizeHttpUrl(item.thumbnailUrl, true);
      return {
        id,
        title: (item.title.trim() || `Projeto ${idx + 1}`).slice(0, 80),
        url,
        side: item.side === 'left' || item.side === 'right' || item.side === 'both' ? item.side : 'both',
        category: item.category.trim().slice(0, 40),
        description: item.description.trim().slice(0, 260),
        thumbnailUrl,
        previewMode: item.previewMode === 'poster' ? 'poster' : 'live',
        visible: Boolean(item.visible),
        order: Number.isFinite(item.order) ? Math.max(0, Math.min(10000, item.order)) : idx + 1,
      };
    });

    const nextIds = new Set(normalizedProjects.map((p) => p.id));

    for (const prev of existingProjects) {
      if (!nextIds.has(prev.id)) {
        batch.delete(doc(db, 'projects', prev.id));
      }
    }
    for (const existingId of existingMeta.keys()) {
      if (!nextIds.has(existingId)) {
        batch.delete(doc(db, 'projects', existingId));
      }
    }

    for (const proj of normalizedProjects) {
      const ref = doc(db, 'projects', proj.id);
      const prevCreated = existingMeta.get(proj.id);
      batch.set(ref, {
        title: proj.title,
        url: proj.url,
        side: proj.side,
        category: proj.category,
        description: proj.description,
        thumbnailUrl: proj.thumbnailUrl,
        previewMode: proj.previewMode,
        visible: proj.visible,
        order: proj.order,
        createdAt: prevCreated || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return {
      ...nextConfig,
      brandName: settingsPayload.brandName,
      topKicker: settingsPayload.topKicker,
      topTitle: settingsPayload.topTitle,
      topDescription: settingsPayload.topDescription,
      videoUrl: settingsPayload.videoUrl,
      videoPoster: settingsPayload.videoPoster,
      videoTitle: settingsPayload.videoTitle,
      mirrorVideoOnSides: settingsPayload.mirrorVideoOnSides,
      bottomTitle: settingsPayload.bottomTitle,
      bottomDescription: settingsPayload.bottomDescription,
      whatsappNumber: settingsPayload.whatsappNumber,
      whatsappDisplay: settingsPayload.whatsappDisplay,
      whatsappMessage: settingsPayload.whatsappMessage,
      whatsappCtaLabel: settingsPayload.whatsappCtaLabel,
      projects: normalizedProjects,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'projects');
  }
}
