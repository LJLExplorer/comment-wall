import { io, type Socket } from 'socket.io-client';
import type { Note, PublicUser } from '../types';
import { ApiError } from './api';

export interface AckOk {
  ok: true;
  [key: string]: unknown;
}

export interface AckErr {
  ok: false;
  error: { code: string; message: string };
}

type Ack = AckOk | AckErr;

export const socket: Socket = io({
  autoConnect: false,
  withCredentials: true,
  transports: ['websocket', 'polling'],
});

export function emitAck<T extends Record<string, unknown> = Record<string, unknown>>(
  event: string,
  payload: unknown,
  timeout = 7000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    socket.timeout(timeout).emit(event, payload, (error: Error | null, response: Ack | undefined) => {
      if (error) {
        reject(new ApiError('网络连接超时，请重试', 'TIMEOUT'));
        return;
      }
      if (!response) {
        reject(new ApiError('服务器没有响应', 'NO_RESPONSE'));
        return;
      }
      if (!response.ok) {
        reject(new ApiError(response.error.message, response.error.code));
        return;
      }
      resolve(response as unknown as T);
    });
  });
}

export interface ServerEvents {
  'note:created': (note: Note) => void;
  'note:updated': (note: Note) => void;
  'note:dragging': (payload: { id: string; x: number; y: number }) => void;
  'note:moved': (payload: { id: string; x: number; y: number; rotation: number; updatedAt: number }) => void;
  'note:liked': (payload: { id: string; count: number; liked: boolean; userId: string }) => void;
  'presence:list': (payload: { users: PublicUser[] }) => void;
}
