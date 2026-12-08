export type Sentiment = 'positive' | 'negative' | 'neutral';
export type ColorKey = 'pink' | 'green' | 'purple' | 'yellow' | 'blue';
export type PaletteMode = 'emotion' | 'classic';
export type ToolMode = 'add' | 'like' | 'drag';

export interface PublicUser {
  id: string;
  name: string;
  avatar: string;
}

export interface AuthedUser extends PublicUser {
  email: string;
}

export interface Note {
  id: string;
  author: PublicUser;
  contentHtml: string;
  x: number;
  y: number;
  rotation: number;
  colorKey: ColorKey;
  sentiment: Sentiment;
  sentimentScore: number;
  createdAt: number;
  updatedAt: number;
  likeCount: number;
  likedByMe: boolean;
}

export interface WorldSize {
  width: number;
  height: number;
}

export interface PendingIntent {
  type: 'create' | 'like';
  x?: number;
  y?: number;
  noteId?: string;
  at: number;
}

export type ToastKind = 'info' | 'success' | 'error';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

export const SENTIMENT_LABEL: Record<Sentiment, string> = {
  positive: '正面',
  negative: '负面',
  neutral: '中性',
};

export const SENTIMENT_COLOR: Record<Sentiment, string> = {
  positive: '#2f9e63',
  negative: '#d94a5f',
  neutral: '#8b8d99',
};

export const CLASSIC_COLORS: Record<
  ColorKey,
  { bg: string; tape: string; ink: string }
> = {
  pink: { bg: '#f7d7de', tape: '#f6b8c4', ink: '#5b3a43' },
  green: { bg: '#d8f4de', tape: '#a9e6bb', ink: '#2f5240' },
  purple: { bg: '#e9dffb', tape: '#c9b4f2', ink: '#463a5f' },
  yellow: { bg: '#fbf0c8', tape: '#f2d98a', ink: '#5b4c25' },
  blue: { bg: '#d6ecfa', tape: '#a8d8f0', ink: '#294a5e' },
};

export const EMOTION_COLORS: Record<
  Sentiment,
  { bg: string; tape: string; ink: string }
> = {
  positive: { bg: '#dff6e6', tape: '#9fd9b2', ink: '#2f5240' },
  negative: { bg: '#fde0e4', tape: '#f2aeb8', ink: '#5d343c' },
  neutral: { bg: '#eeeef2', tape: '#cfcfd8', ink: '#4a4b55' },
};
