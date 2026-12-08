import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { config } from './config';
import type { Store } from './db';
import { hashToken, readCookie } from './auth';
import { NoteError, createNote, moveNote, normalizePosition, toggleLike, updateNote } from './note-service';
import type { AuthedUser, PublicUser, RealtimeAck } from './types';

type Ack<T = Record<string, unknown>> = (response: RealtimeAck<T>) => void;

interface PresenceEntry {
  user: PublicUser;
  sockets: Set<string>;
}

interface RateWindow {
  start: number;
  count: number;
}

interface SocketData {
  user: AuthedUser | null;
  normal: RateWindow;
  drag: RateWindow;
}

const createSchema = z.object({
  contentHtml: z.string().min(1).max(4000),
  x: z.number().finite(),
  y: z.number().finite(),
});

const updateSchema = z.object({
  id: z.string().min(1).max(64),
  contentHtml: z.string().min(1).max(4000),
});

const moveSchema = z.object({
  id: z.string().min(1).max(64),
  x: z.number().finite(),
  y: z.number().finite(),
  rotation: z.number().finite(),
});

const dragSchema = z.object({
  id: z.string().min(1).max(64),
  x: z.number().finite(),
  y: z.number().finite(),
});

const likeSchema = z.object({
  id: z.string().min(1).max(64),
  liked: z.boolean(),
});

function take(socket: Socket, bucket: 'normal' | 'drag', max: number, windowMs = 10_000): boolean {
  const data = socket.data as SocketData;
  const now = Date.now();
  const current = data[bucket];
  if (!current || now - current.start > windowMs) {
    data[bucket] = { start: now, count: 1 };
    return true;
  }
  if (current.count >= max) return false;
  current.count += 1;
  return true;
}

function fail(ack: Ack | undefined, code: string, message: string): void {
  if (typeof ack === 'function') ack({ ok: false, error: { code, message } });
}

function replyError(ack: Ack | undefined, error: unknown): void {
  if (error instanceof NoteError) {
    fail(ack, error.code, error.message);
    return;
  }
  if (error instanceof z.ZodError) {
    fail(ack, 'INVALID_INPUT', error.issues[0]?.message ?? '参数不合法');
    return;
  }
  console.error('[socket] handler error:', error);
  fail(ack, 'INTERNAL_ERROR', '操作失败，请稍后再试');
}

export function attachRealtime(io: Server, store: Store): void {
  const presence = new Map<string, PresenceEntry>();

  const presenceList = (): PublicUser[] => Array.from(presence.values()).map((entry) => entry.user);

  const broadcastPresence = (): void => {
    io.emit('presence:list', { users: presenceList() });
  };

  io.use((socket, next) => {
    const token = readCookie(socket.handshake.headers.cookie, config.cookieName);
    let user: AuthedUser | null = null;
    if (token) {
      const session = store.findSession(hashToken(token));
      if (session) user = session.user;
    }
    (socket.data as SocketData).user = user;
    (socket.data as SocketData).normal = { start: 0, count: 0 };
    (socket.data as SocketData).drag = { start: 0, count: 0 };
    next();
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket.data as SocketData).user;

    if (user) {
      const entry = presence.get(user.id);
      if (entry) {
        entry.sockets.add(socket.id);
      } else {
        presence.set(user.id, {
          user: { id: user.id, name: user.name, avatar: user.avatar },
          sockets: new Set([socket.id]),
        });
      }
      broadcastPresence();
    }

    socket.on('disconnect', () => {
      if (!user) return;
      const entry = presence.get(user.id);
      if (!entry) return;
      entry.sockets.delete(socket.id);
      if (entry.sockets.size === 0) presence.delete(user.id);
      broadcastPresence();
    });

    const requireUser = (ack: Ack | undefined): AuthedUser | null => {
      if (!user) {
        fail(ack, 'AUTH_REQUIRED', '请先登录后再操作');
        return null;
      }
      return user;
    };

    socket.on('note:create', (payload, ack?: Ack<{ note: unknown }>) => {
      const me = requireUser(ack);
      if (!me) return;
      if (!take(socket, 'normal', 20)) return fail(ack, 'RATE_LIMITED', '操作太频繁，请稍后再试');
      try {
        const input = createSchema.parse(payload);
        const note = createNote(store, me, input);
        io.emit('note:created', note);
        ack?.({ ok: true, note });
      } catch (error) {
        replyError(ack, error);
      }
    });

    socket.on('note:update', (payload, ack?: Ack<{ note: unknown }>) => {
      const me = requireUser(ack);
      if (!me) return;
      if (!take(socket, 'normal', 20)) return fail(ack, 'RATE_LIMITED', '操作太频繁，请稍后再试');
      try {
        const input = updateSchema.parse(payload);
        const note = updateNote(store, me, input);
        io.emit('note:updated', note);
        ack?.({ ok: true, note });
      } catch (error) {
        replyError(ack, error);
      }
    });

    socket.on('note:drag', (payload, ack?: Ack) => {
      const me = requireUser(ack);
      if (!me) return;
      if (!take(socket, 'drag', 80)) return fail(ack, 'RATE_LIMITED', '拖动太快了');
      try {
        const input = dragSchema.parse(payload);
        const existing = store.getNote(input.id, me.id);
        if (!existing) throw new NoteError('NOT_FOUND', '评论不存在', 404);
        if (existing.author.id !== me.id) throw new NoteError('FORBIDDEN', '只能拖动自己的评论', 403);
        const pos = normalizePosition(input.x, input.y);
        socket.broadcast.emit('note:dragging', { id: input.id, x: pos.x, y: pos.y });
        ack?.({ ok: true });
      } catch (error) {
        replyError(ack, error);
      }
    });

    socket.on('note:move', (payload, ack?: Ack<{ note: unknown }>) => {
      const me = requireUser(ack);
      if (!me) return;
      if (!take(socket, 'normal', 20)) return fail(ack, 'RATE_LIMITED', '操作太频繁，请稍后再试');
      try {
        const input = moveSchema.parse(payload);
        const note = moveNote(store, me, input);
        io.emit('note:moved', {
          id: note.id,
          x: note.x,
          y: note.y,
          rotation: note.rotation,
          updatedAt: note.updatedAt,
        });
        ack?.({ ok: true, note });
      } catch (error) {
        replyError(ack, error);
      }
    });

    socket.on('note:like', (payload, ack?: Ack<{ likeCount: number; liked: boolean }>) => {
      const me = requireUser(ack);
      if (!me) return;
      if (!take(socket, 'normal', 30)) return fail(ack, 'RATE_LIMITED', '操作太频繁，请稍后再试');
      try {
        const input = likeSchema.parse(payload);
        const result = toggleLike(store, me, input);
        io.emit('note:liked', {
          id: result.noteId,
          count: result.count,
          liked: result.liked,
          userId: result.userId,
        });
        ack?.({ ok: true, likeCount: result.count, liked: result.liked });
      } catch (error) {
        replyError(ack, error);
      }
    });
  });
}
