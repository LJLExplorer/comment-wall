import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { AppConfig } from './config';
import type { Store } from './db';
import type { AuthedUser } from './types';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return part.slice(eq + 1).trim();
      }
    }
  }
  return undefined;
}

export function createSessionToken(store: Store, userId: string, ttlMs: number): { token: string; expiresAt: number } {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + ttlMs;
  store.createSession(hashToken(token), userId, expiresAt);
  return { token, expiresAt };
}

export function attachUser(store: Store, config: AppConfig) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const token = readCookie(req.headers.cookie, config.cookieName);
    if (token) {
      const session = store.findSession(hashToken(token));
      if (session) req.user = session.user as AuthedUser;
    }
    next();
  };
}

const credentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(120)
    .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), '请输入有效邮箱'),
  password: z.string().min(6, '密码至少 6 位').max(30, '密码最多 30 位'),
});

function authLimiter() {
  return rateLimit({
    windowMs: 60_000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: '操作太频繁，请稍后再试' } },
  });
}

function cookieOptions(config: AppConfig) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: config.cookieSecure,
    path: '/',
    maxAge: config.sessionTtlMs,
  };
}

function displayNameFromEmail(email: string): string {
  const prefix = email.split('@')[0] ?? '匿名用户';
  return prefix.slice(0, 16) || '匿名用户';
}

export function createAuthRouter(store: Store, config: AppConfig): Router {
  const router = Router();
  const limiter = authLimiter();

  router.get('/me', (req, res) => {
    res.json({ user: req.user ?? null });
  });

  router.post('/register', limiter, (req, res) => {
    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'INVALID_INPUT', message: parsed.error.issues[0]?.message ?? '参数不合法' },
      });
    }
    const { email, password } = parsed.data;
    if (store.findUserByEmail(email)) {
      return res.status(409).json({ error: { code: 'EMAIL_TAKEN', message: '该邮箱已注册，请直接登录' } });
    }

    const count = store.countUsers();
    const avatar = `/avatars/u${(count % 8) + 1}.png`;
    const user = store.createUser({
      id: randomUUID(),
      email,
      name: displayNameFromEmail(email),
      avatar,
      passwordHash: bcrypt.hashSync(password, 10),
    });

    const { token } = createSessionToken(store, user.id, config.sessionTtlMs);
    res.cookie(config.cookieName, token, cookieOptions(config));
    res.status(201).json({ user });
  });

  router.post('/login', limiter, (req, res) => {
    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'INVALID_INPUT', message: parsed.error.issues[0]?.message ?? '参数不合法' },
      });
    }
    const { email, password } = parsed.data;
    const row = store.findUserByEmail(email);
    if (!row || !bcrypt.compareSync(password, row.password_hash)) {
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: '账号密码错误！' } });
    }

    const { token } = createSessionToken(store, row.id, config.sessionTtlMs);
    res.cookie(config.cookieName, token, cookieOptions(config));
    res.json({ user: { id: row.id, email: row.email, name: row.name, avatar: row.avatar } });
  });

  router.post('/logout', (req, res) => {
    const token = readCookie(req.headers.cookie, config.cookieName);
    if (token) store.deleteSession(hashToken(token));
    res.clearCookie(config.cookieName, { path: '/' });
    res.json({ ok: true });
  });

  return router;
}
