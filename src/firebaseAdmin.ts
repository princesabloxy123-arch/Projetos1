import { getAuth, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  app,
  db,
  DEFAULT_PORTFOLIO_CONFIG,
  enrichAndMergeShowcaseProjects,
  handleFirestoreError,
  OperationType,
  sanitizeHttpUrl,
  setActiveAuthUser,
} from './firebase';
import type {
  AnalyticsEventRecord,
  AnalyticsEventType,
  ContactMessageRecord,
  PortfolioConfig,
  ProjectItem,
} from './types';

export const auth = getAuth(app);

onAuthStateChanged(auth, (user) => {
  setActiveAuthUser(user);
});

function sanitizeDocId(rawId: string, fallbackIndex: number): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `proj-${Date.now()}-${fallbackIndex}`;
}

export async function fetchAllProjectsForAdmin(): Promise<ProjectItem[]> {
  const projectsPath = 'projects';
  try {
    const q = query(collection(db, projectsPath), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs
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
    return enrichAndMergeShowcaseProjects(list);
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
    videoUrl: sanitizeHttpUrl(nextConfig.videoUrl, false, true),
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

  try {
    const existingSnap = await getDocs(query(collection(db, 'projects'), limit(100)));
    const existingMeta = new Map<string, Timestamp>();
    existingSnap.docs.forEach((d) => {
      const cAt = d.data().createdAt as Timestamp | undefined;
      if (cAt) existingMeta.set(d.id, cAt);
    });

    const batch = writeBatch(db);
    const normalizedProjects: ProjectItem[] = nextConfig.projects.slice(0, 100).map((item, idx) => {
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

export async function fetchContactMessagesForAdmin(): Promise<ContactMessageRecord[]> {
  const path = 'contactMessages';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        const ms = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
        const label =
          ts && typeof ts.toDate === 'function'
            ? ts.toDate().toLocaleString('pt-BR')
            : 'Recente';
        return {
          id: d.id,
          senderName: typeof data.senderName === 'string' ? data.senderName : 'Visitante',
          senderEmail: typeof data.senderEmail === 'string' ? data.senderEmail : '',
          senderWhatsapp: typeof data.senderWhatsapp === 'string' ? data.senderWhatsapp : '',
          projectTitle: typeof data.projectTitle === 'string' ? data.projectTitle : 'Geral',
          message: typeof data.message === 'string' ? data.message : '',
          createdAtLabel: label,
          _ms: ms,
        };
      })
      .sort((a, b) => b._ms - a._ms)
      .map(({ _ms: _ignored, ...rest }) => rest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteContactMessageForAdmin(id: string): Promise<void> {
  const path = `contactMessages/${id}`;
  try {
    await deleteDoc(doc(db, 'contactMessages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAnalyticsEventsForAdmin(): Promise<AnalyticsEventRecord[]> {
  const path = 'analyticsEvents';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        const ms = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
        const label =
          ts && typeof ts.toDate === 'function'
            ? ts.toDate().toLocaleString('pt-BR')
            : 'Recente';
        const rawType = typeof data.eventType === 'string' ? data.eventType : 'page_view';
        const eventType: AnalyticsEventType =
          rawType === 'project_open' ||
          rawType === 'whatsapp_click' ||
          rawType === 'video_play' ||
          rawType === 'flash_cinema' ||
          rawType === 'chat_open'
            ? rawType
            : 'page_view';
        const deviceType =
          data.deviceType === 'Celular' || data.deviceType === 'Tablet'
            ? data.deviceType
            : 'Computador';

        return {
          id: d.id,
          eventType,
          targetTitle: typeof data.targetTitle === 'string' ? data.targetTitle : 'Vitrine Principal',
          deviceType,
          os: typeof data.os === 'string' ? data.os : 'Outro',
          browser: typeof data.browser === 'string' ? data.browser : 'Outro',
          regionLabel: typeof data.regionLabel === 'string' ? data.regionLabel : '',
          createdAtLabel: label,
          createdAtMs: ms,
        } satisfies AnalyticsEventRecord;
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function clearAnalyticsEventsForAdmin(ids: string[]): Promise<void> {
  const path = 'analyticsEvents';
  if (ids.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of ids.slice(0, 150)) {
      batch.delete(doc(db, 'analyticsEvents', id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

