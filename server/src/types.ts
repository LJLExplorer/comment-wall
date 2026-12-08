export type Sentiment = 'positive' | 'negative' | 'neutral';

export type ColorKey = 'pink' | 'green' | 'purple' | 'yellow' | 'blue';

export interface PublicUser {
  id: string;
  name: string;
  avatar: string;
}

export interface AuthedUser extends PublicUser {
  email: string;
}

export interface NoteView {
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

export interface RealtimeAckError {
  ok: false;
  error: { code: string; message: string };
}

export type RealtimeAck<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | RealtimeAckError;
