import { initializeApp } from 'firebase/app';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { ADMIN_EMAIL, DEFAULT_PORTFOLIO_CONFIG } from './defaults';
import type { PortfolioConfig, ProjectItem } from './types';

export { ADMIN_EMAIL, DEFAULT_PORTFOLIO_CONFIG };

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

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

let activeAuthUser: User | null = null;

export function setActiveAuthUser(user: User | null): void {
  activeAuthUser = user;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: activeAuthUser?.uid,
      email: activeAuthUser?.email,
      emailVerified: activeAuthUser?.emailVerified,
      isAnonymous: activeAuthUser?.isAnonymous,
      tenantId: activeAuthUser?.tenantId,
      providerInfo:
        activeAuthUser?.providerData?.map((provider) => ({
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

export function sanitizeHttpUrl(raw: string, allowAssets = false): string {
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

export async function fetchPublicPortfolio(): Promise<PortfolioConfig> {
  let baseConfig = { ...DEFAULT_PORTFOLIO_CONFIG };
  const settingsPath = 'portfolio/main';

  const [settingsResult, projectsResult] = await Promise.allSettled([
    getDoc(doc(db, 'portfolio', 'main')),
    getDocs(query(collection(db, 'projects'), where('visible', '==', true), limit(100))),
  ]);

  if (settingsResult.status === 'fulfilled') {
    const snap = settingsResult.value;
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
  } else {
    handleFirestoreError(settingsResult.reason, OperationType.GET, settingsPath);
  }

  if (projectsResult.status === 'fulfilled') {
    const projects: ProjectItem[] = projectsResult.value.docs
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
  }

  handleFirestoreError(projectsResult.reason, OperationType.LIST, 'projects');
}
