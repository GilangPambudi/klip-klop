export type ShareStatus = "moving" | "ready" | "missing" | "ended";

export interface ShareRow {
  id: number;
  code: string;
  path: string;
  title: string;
  size: number;
  views: number;
  durationMs: number;
  width: number;
  height: number;
  allowDownload: boolean;
  status: ShareStatus;
  createdAt: string;
  expiresAt: string | null;
  endedAt: string | null;
}

export interface SharePage {
  rows: ShareRow[];
  total: number;
  pages: number;
  page: number;
}

export type ShareStage = "preparing" | "waiting" | "sending" | "done" | "failed";

export interface ShareProgress {
  stage: ShareStage;
  percent: number;
  error: string | null;
  codeTaken: boolean;
  share: ShareRow | null;
}

export interface StorageState {
  configured: boolean;
  online: boolean;
  used: number;
  limit: number;
  count: number;
  error: string | null;
}

export interface SharingOptions {
  configured: boolean;
  defaultKeep: string;
  uploadMaxMb: number;
}

export interface UploadInfo {
  id: string;
  url: string;
  title: string;
  duration: number;
  heights: number[];
  previewUrl: string;
}
