import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as createClient, type Socket } from 'socket.io-client';
import { Server } from 'socket.io';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { Store } from '../src/db';
import { createApp } from '../src/app';
import { attachRealtime } from '../src/realtime';
import { createSessionToken } from '../src/auth';

let store: Store;
let server: http.Server;
let io: Server;
let port = 0;
let tokenA = '';
let tokenB = '';
let userAId = '';
let userBId = '';
const clients: Socket[] = [];

function connect(token?: string): Socket {
  const client = createClient(`http://127.0.0.1:${port}`, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    extraHeaders: token ? { Cookie: `cw_session=${token}` } : {},
  });
  clients.push(client);
  return client;
}

function waitConnect(socket: Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve());
    socket.once('connect_error', (error) => reject(error));
  });
}

function once<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve) => socket.once(event, (payload: T) => resolve(payload)));
}

function ack<T>(socket: Socket, event: string, payload: unknown): Promise<T & { ok: boolean; error?: { code: string } }> {
  return new Promise((resolve, reject) => {
    socket.timeout(4000).emit(event, payload, (error: Error | null, response: T & { ok: boolean }) => {
      if (error) reject(error);
      else resolve(response);
    });
  });
}

beforeAll(async () => {
  store = new Store(':memory:');
  const passwordHash = bcrypt.hashSync('123456', 4);
  const userA = store.createUser({
    id: randomUUID(),
    email: 'a@test.com',
    name: '测试甲',
    avatar: '/avatars/u1.png',
    passwordHash,
  });
  const userB = store.createUser({
    id: randomUUID(),
    email: 'b@test.com',
    name: '测试乙',
    avatar: '/avatars/u2.png',
    passwordHash,
  });
  userAId = userA.id;
  userBId = userB.id;
  tokenA = createSessionToken(store, userA.id, 60_000).token;
  tokenB = createSessionToken(store, userB.id, 60_000).token;

  server = http.createServer(createApp(store, { staticDir: null }));
  io = new Server(server, { cors: { origin: true, credentials: true } });
  attachRealtime(io, store);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  for (const client of clients) client.close();
  io.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  store.close();
});

describe('realtime', () => {
  it('两名用户在线时能看到彼此，并实时收到新评论/点赞/拖动/移动', async () => {
    const clientA = connect(tokenA);
    const clientB = connect(tokenB);

    const presence = new Promise<{ users: Array<{ id: string }> }>((resolve) => {
      clientA.on('presence:list', (payload: { users: Array<{ id: string }> }) => {
        if (payload.users.some((u) => u.id === userAId) && payload.users.some((u) => u.id === userBId)) {
          resolve(payload);
        }
      });
    });

    await Promise.all([waitConnect(clientA), waitConnect(clientB)]);
    await presence;

    const createdForB = once<{ id: string; author: { name: string }; likeCount: number }>(clientB, 'note:created');
    const createAck = await ack<{ ok: boolean; note: { id: string } }>(clientA, 'note:create', {
      contentHtml: '<p>实时测试评论</p>',
      x: 200,
      y: 200,
    });
    const created = await createdForB;
    expect(createAck.ok).toBe(true);
    expect(created.author.name).toBe('测试甲');
    expect(created.id).toBe(createAck.note.id);

    const forbidden = await ack<{ ok: boolean; error?: { code: string } }>(clientB, 'note:update', {
      id: created.id,
      contentHtml: '<p>越权修改</p>',
    });
    expect(forbidden.ok).toBe(false);
    expect(forbidden.error?.code).toBe('FORBIDDEN');

    const likedForA = once<{ count: number; userId: string }>(clientA, 'note:liked');
    const likeAck = await ack<{ ok: boolean; likeCount: number }>(clientB, 'note:like', {
      id: created.id,
      liked: true,
    });
    const liked = await likedForA;
    expect(likeAck.ok).toBe(true);
    expect(liked.count).toBe(1);
    expect(liked.userId).toBe(userBId);

    const dragForB = once<{ x: number; y: number }>(clientB, 'note:dragging');
    await ack(clientA, 'note:drag', { id: created.id, x: 320, y: 260 });
    const dragged = await dragForB;
    expect(dragged.x).toBe(320);
    expect(dragged.y).toBe(260);

    const movedForB = once<{ x: number; y: number; rotation: number }>(clientB, 'note:moved');
    await ack(clientA, 'note:move', { id: created.id, x: 420, y: 300, rotation: 2 });
    const moved = await movedForB;
    expect(moved.x).toBe(420);
    expect(moved.rotation).toBe(2);

    const stored = store.getNote(created.id, null);
    expect(stored?.x).toBe(420);
    expect(stored?.likeCount).toBe(1);
  });

  it('访客可以看直播，但写操作被拒绝', async () => {
    const guest = connect();
    await waitConnect(guest);

    const received = once<{ id: string }>(guest, 'note:created');
    const author = connect(tokenA);
    await waitConnect(author);
    await ack(author, 'note:create', { contentHtml: '<p>给访客看的评论</p>', x: 600, y: 400 });
    const payload = await received;
    expect(payload.id).toBeTruthy();

    const denied = await ack<{ ok: boolean; error?: { code: string } }>(guest, 'note:create', {
      contentHtml: '<p>访客写评论</p>',
      x: 10,
      y: 10,
    });
    expect(denied.ok).toBe(false);
    expect(denied.error?.code).toBe('AUTH_REQUIRED');
  });
});
