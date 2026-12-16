export type ProjectSide = 'both' | 'left' | 'right';

export type ProjectPreviewMode = 'live' | 'poster';

export interface ProjectItem {
  id: string;
  title: string;
  url: string;
  side: ProjectSide;
  category: string;
  description: string;
  thumbnailUrl: string;
  previewMode: ProjectPreviewMode;
  visible: boolean;
  order: number;
}

export interface PortfolioConfig {
  brandName: string;
  topKicker: string;
  topTitle: string;
  topDescription: string;
  videoUrl: string;
  videoPoster: string;
  videoTitle: string;
  mirrorVideoOnSides: boolean;
  bottomTitle: string;
  bottomDescription: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  whatsappMessage: string;
  whatsappCtaLabel: string;
  projects: ProjectItem[];
}

export interface AdminAuthStatus {
  configured: boolean;
  envManaged: boolean;
}

export type PollOptionKey = 'excelente' | 'muito_bom' | 'inovador' | 'quero_contratar';

export interface PollCounts {
  excelente: number;
  muito_bom: number;
  inovador: number;
  quero_contratar: number;
  total: number;
}

export interface ProjectReview {
  id: string;
  authorName: string;
  state: string;
  city: string;
  projectTitle: string;
  rating: number;
  comment: string;
  visible: boolean;
  createdAtLabel?: string;
}

export interface ContactMessageInput {
  senderName: string;
  senderEmail: string;
  senderWhatsapp: string;
  projectTitle: string;
  message: string;
}

export interface ContactMessageRecord extends ContactMessageInput {
  id: string;
  createdAtLabel: string;
}

export type AnalyticsEventType =
  | 'page_view'
  | 'project_open'
  | 'whatsapp_click'
  | 'video_play'
  | 'flash_cinema'
  | 'chat_open';

export interface AnalyticsEventInput {
  eventType: AnalyticsEventType;
  targetTitle: string;
  deviceType: 'Celular' | 'Tablet' | 'Computador';
  os: string;
  browser: string;
  regionLabel: string;
}

export interface AnalyticsEventRecord extends AnalyticsEventInput {
  id: string;
  createdAtLabel: string;
  createdAtMs: number;
}

export type FbPostKind = 'post' | 'reel';
export type FbRecurrence = 'once' | 'daily' | 'every_3_days' | 'weekly';
export type FbPostStatus = 'draft' | 'scheduled' | 'published' | 'failed';

export interface FbScheduledPost {
  id: string;
  kind: FbPostKind;
  topic: string;
  caption: string;
  reelScript: string;
  firstComment: string;
  videoUrl: string;
  ctaTarget: 'vitrine' | 'games' | 'whatsapp';
  recurrence: FbRecurrence;
  scheduledAtIso: string;
  status: FbPostStatus;
  metaPostId?: string;
  lastError?: string;
  publishedAtIso?: string;
  createdAtIso: string;
}

export interface FbAutoReplyLog {
  id: string;
  channel: 'comment' | 'messenger' | 'simulation';
  senderName: string;
  incomingText: string;
  replyText: string;
  status: 'sent' | 'simulated' | 'error';
  errorDetail?: string;
  createdAtIso: string;
}

export interface FbAgentPublicConfig {
  pageId: string;
  pageName: string;
  showcaseUrl: string;
  gamesHighlightText: string;
  whatsappUrl: string;
  autoReplyComments: boolean;
  autoReplyMessenger: boolean;
  commentKeywords: string;
  useAiForReplies: boolean;
  fallbackReplyTemplate: string;
  hasPageToken: boolean;
  hasAppSecret: boolean;
  hasVerifyToken: boolean;
  geminiConfigured: boolean;
}

export interface FbAgentStateResponse {
  config: FbAgentPublicConfig;
  posts: FbScheduledPost[];
  logs: FbAutoReplyLog[];
  webhookUrl: string;
}
