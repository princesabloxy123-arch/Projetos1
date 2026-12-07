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
