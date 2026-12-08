import type { Store } from './db';
import { config } from './config';
import { cleanHtml, plainText } from './sanitize';
import { analyzeSentiment } from './sentiment';
import type { AuthedUser, ColorKey, NoteView } from './types';

export const COLOR_KEYS: ColorKey[] = ['pink', 'green', 'purple', 'yellow', 'blue'];
export const MAX_CONTENT_LENGTH = 500;
const NOTE_MARGIN = 24;
const NOTE_WIDTH = 320;
const NOTE_ESTIMATED_HEIGHT = 280;

export class NoteError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = 'NoteError';
  }
}

export function pickColor(): ColorKey {
  return COLOR_KEYS[Math.floor(Math.random() * COLOR_KEYS.length)] ?? 'yellow';
}

export function randomRotation(): number {
  return Number((Math.random() * 12 - 6).toFixed(2));
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizePosition(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.round(clamp(x, NOTE_MARGIN, config.world.width - NOTE_WIDTH - NOTE_MARGIN)),
    y: Math.round(clamp(y, NOTE_MARGIN, config.world.height - NOTE_ESTIMATED_HEIGHT - NOTE_MARGIN)),
  };
}

function prepareContent(contentHtml: string): {
  contentHtml: string;
  contentText: string;
  sentiment: ReturnType<typeof analyzeSentiment>;
} {
  const clean = cleanHtml(contentHtml);
  const text = plainText(clean);
  if (text.length === 0) {
    throw new NoteError('EMPTY_CONTENT', '评论内容不能为空');
  }
  if (text.length > MAX_CONTENT_LENGTH) {
    throw new NoteError('CONTENT_TOO_LONG', `评论最多 ${MAX_CONTENT_LENGTH} 字`);
  }
  return { contentHtml: clean, contentText: text, sentiment: analyzeSentiment(text) };
}

export function createNote(
  store: Store,
  user: AuthedUser,
  input: { contentHtml: string; x: number; y: number },
): NoteView {
  const prepared = prepareContent(input.contentHtml);
  const pos = normalizePosition(input.x, input.y);
  return store.createNote({
    authorId: user.id,
    contentHtml: prepared.contentHtml,
    contentText: prepared.contentText,
    x: pos.x,
    y: pos.y,
    rotation: randomRotation(),
    colorKey: pickColor(),
    sentiment: prepared.sentiment.sentiment,
    sentimentScore: prepared.sentiment.score,
  });
}

export function updateNote(
  store: Store,
  user: AuthedUser,
  input: { id: string; contentHtml: string },
): NoteView {
  const existing = store.getNote(input.id, user.id);
  if (!existing) throw new NoteError('NOT_FOUND', '评论不存在', 404);
  if (existing.author.id !== user.id) {
    throw new NoteError('FORBIDDEN', '只能编辑自己的评论', 403);
  }
  const prepared = prepareContent(input.contentHtml);
  return store.updateNoteContent(
    input.id,
    {
      contentHtml: prepared.contentHtml,
      contentText: prepared.contentText,
      sentiment: prepared.sentiment.sentiment,
      sentimentScore: prepared.sentiment.score,
      colorKey: existing.colorKey,
    },
    user.id,
  );
}

export function moveNote(
  store: Store,
  user: AuthedUser,
  input: { id: string; x: number; y: number; rotation: number },
): NoteView {
  const existing = store.getNote(input.id, user.id);
  if (!existing) throw new NoteError('NOT_FOUND', '评论不存在', 404);
  if (existing.author.id !== user.id) {
    throw new NoteError('FORBIDDEN', '只能拖动自己的评论', 403);
  }
  const pos = normalizePosition(input.x, input.y);
  const rotation = Math.round(clamp(input.rotation, -8, 8) * 100) / 100;
  return store.moveNote(input.id, pos.x, pos.y, rotation, user.id);
}

export function toggleLike(store: Store, user: AuthedUser, input: { id: string; liked: boolean }): {
  noteId: string;
  count: number;
  liked: boolean;
  userId: string;
} {
  const existing = store.getNote(input.id, user.id);
  if (!existing) throw new NoteError('NOT_FOUND', '评论不存在', 404);
  if (existing.author.id === user.id) {
    throw new NoteError('SELF_LIKE', '不能给自己的建议点赞');
  }
  const count = store.toggleLike(input.id, user.id, input.liked);
  return { noteId: input.id, count, liked: input.liked, userId: user.id };
}
