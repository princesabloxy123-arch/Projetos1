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
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  ADMIN_EMAIL,
  DEFAULT_PORTFOLIO_CONFIG,
  enrichAndMergeShowcaseProjects,
  OFFICIAL_SHOWCASE_PROJECTS,
} from './defaults';
import type {
  AnalyticsEventInput,
  ContactMessageInput,
  PollCounts,
  PollOptionKey,
  PortfolioConfig,
  ProjectItem,
  ProjectReview,
} from './types';

export {
  ADMIN_EMAIL,
  DEFAULT_PORTFOLIO_CONFIG,
  enrichAndMergeShowcaseProjects,
  OFFICIAL_SHOWCASE_PROJECTS,
};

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

export function sanitizeHttpUrl(
  raw: string,
  allowAssets = false,
  allowUploads = false
): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (allowAssets && trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  if (allowUploads && trimmed.startsWith('/uploads/')) {
    return trimmed.slice(0, 500);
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
          typeof data.whatsappNumber === 'string' &&
          !data.whatsappNumber.includes('981154517')
            ? data.whatsappNumber
            : baseConfig.whatsappNumber,
        whatsappDisplay:
          typeof data.whatsappDisplay === 'string' &&
          !data.whatsappDisplay.includes('98115-4517')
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

    const mergedProjects = enrichAndMergeShowcaseProjects(projects);

    return {
      ...baseConfig,
      projects: mergedProjects,
    };
  }

  handleFirestoreError(projectsResult.reason, OperationType.LIST, 'projects');
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '-');
}

function formatTimestampPtBr(ts: unknown): string {
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as Timestamp).toDate === 'function') {
    try {
      return (ts as Timestamp).toDate().toLocaleDateString('pt-BR');
    } catch {
      return 'Recente';
    }
  }
  return 'Recente';
}

export const INITIAL_POLL_BASELINE: PollCounts = {
  excelente: 148,
  inovador: 88,
  muito_bom: 52,
  quero_contratar: 32,
  total: 320,
};

export async function fetchPollCounts(): Promise<PollCounts> {
  const counts: PollCounts = { ...INITIAL_POLL_BASELINE };
  try {
    const q = query(
      collection(db, 'pollVotes'),
      where('option', 'in', ['excelente', 'muito_bom', 'inovador', 'quero_contratar']),
      limit(500)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const opt: unknown = d.data().option;
      if (
        opt === 'excelente' ||
        opt === 'muito_bom' ||
        opt === 'inovador' ||
        opt === 'quero_contratar'
      ) {
        counts[opt] += 1;
        counts.total += 1;
      }
    }
    return counts;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'pollVotes');
  }
}

export async function submitPollVote(option: PollOptionKey): Promise<void> {
  const id = makeSafeId('vote');
  const path = `pollVotes/${id}`;
  try {
    await setDoc(doc(db, 'pollVotes', id), {
      option,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchPublicReviews(): Promise<ProjectReview[]> {
  try {
    const q = query(collection(db, 'reviews'), where('visible', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const createdAtMs =
          data.createdAt && typeof data.createdAt === 'object' && 'toMillis' in data.createdAt
            ? Number((data.createdAt as Timestamp).toMillis())
            : 0;
        return {
          id: d.id,
          authorName: typeof data.authorName === 'string' ? data.authorName : 'Visitante',
          state: typeof data.state === 'string' ? data.state : 'AP',
          city: typeof data.city === 'string' ? data.city : '',
          projectTitle: typeof data.projectTitle === 'string' ? data.projectTitle : 'Vitrine',
          rating: typeof data.rating === 'number' ? Math.max(1, Math.min(5, Math.round(data.rating))) : 5,
          comment: typeof data.comment === 'string' ? data.comment : '',
          visible: Boolean(data.visible),
          createdAtLabel: formatTimestampPtBr(data.createdAt),
          _createdAtMs: createdAtMs,
        };
      })
      .sort((a, b) => b._createdAtMs - a._createdAtMs)
      .map(({ _createdAtMs: _ignored, ...rest }) => rest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function submitProjectReview(input: {
  authorName: string;
  state: string;
  city: string;
  projectTitle: string;
  rating: number;
  comment: string;
}): Promise<ProjectReview> {
  const id = makeSafeId('rev');
  const path = `reviews/${id}`;
  const cleanState = input.state.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2) || 'AP';
  const payload = {
    authorName: input.authorName.trim().slice(0, 60),
    state: cleanState.length === 2 ? cleanState : 'AP',
    city: input.city.trim().slice(0, 60),
    projectTitle: (input.projectTitle.trim() || 'Projetos em Geral').slice(0, 80),
    rating: Math.max(1, Math.min(5, Math.round(input.rating))),
    comment: input.comment.trim().slice(0, 400),
    visible: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'reviews', id), payload);
    return {
      id,
      authorName: payload.authorName,
      state: payload.state,
      city: payload.city,
      projectTitle: payload.projectTitle,
      rating: payload.rating,
      comment: payload.comment,
      visible: true,
      createdAtLabel: 'Agora mesmo',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitContactMessage(input: ContactMessageInput): Promise<void> {
  const id = makeSafeId('msg');
  const path = `contactMessages/${id}`;
  const payload = {
    senderName: input.senderName.trim().slice(0, 80),
    senderEmail: input.senderEmail.trim().slice(0, 120),
    senderWhatsapp: input.senderWhatsapp.trim().slice(0, 30),
    projectTitle: (input.projectTitle.trim() || 'Contato Geral').slice(0, 80),
    message: input.message.trim().slice(0, 1000),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'contactMessages', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const VALID_ANALYTICS_EVENTS = new Set([
  'page_view',
  'project_open',
  'whatsapp_click',
  'video_play',
  'flash_cinema',
  'chat_open',
]);

export async function submitAnalyticsEvent(input: AnalyticsEventInput): Promise<void> {
  const id = makeSafeId('evt');
  const path = `analyticsEvents/${id}`;
  const eventType = VALID_ANALYTICS_EVENTS.has(input.eventType) ? input.eventType : 'page_view';
  const deviceType =
    input.deviceType === 'Celular' || input.deviceType === 'Tablet'
      ? input.deviceType
      : 'Computador';

  const payload = {
    eventType,
    targetTitle: (input.targetTitle.trim() || 'Vitrine Principal').slice(0, 80),
    deviceType,
    os: (input.os.trim() || 'Outro').slice(0, 30),
    browser: (input.browser.trim() || 'Outro').slice(0, 30),
    regionLabel: input.regionLabel.trim().slice(0, 80),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'analyticsEvents', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

