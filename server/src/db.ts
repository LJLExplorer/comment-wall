import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import type { AuthedUser, ColorKey, NoteView, PublicUser, Sentiment } from './types';

export interface UserRow {
  id: string;
  email: string;
  name: string;
  avatar: string;
  password_hash: string;
  created_at: number;
}

interface NoteRow {
  id: string;
  author_id: string;
  content_html: string;
  content_text: string;
  x: number;
  y: number;
  rotation: number;
  color_key: ColorKey;
  sentiment: Sentiment;
  sentiment_score: number;
  created_at: number;
  updated_at: number;
  version: number;
  author_name: string;
  author_avatar: string;
  like_count: number;
  liked: number;
}

export interface CreateNoteInput {
  authorId: string;
  contentHtml: string;
  contentText: string;
  x: number;
  y: number;
  rotation: number;
  colorKey: ColorKey;
  sentiment: Sentiment;
  sentimentScore: number;
}

export interface SessionLookup {
  user: AuthedUser;
  expiresAt: number;
}

const NOTE_SELECT = `
  SELECT n.*, u.name AS author_name, u.avatar AS author_avatar,
    (SELECT COUNT(*) FROM likes l WHERE l.note_id = n.id) AS like_count,
    EXISTS(SELECT 1 FROM likes l2 WHERE l2.note_id = n.id AND l2.user_id = @viewer) AS liked
  FROM notes n
  JOIN users u ON u.id = n.author_id
`;

export class Store {
  readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.db.pragma('busy_timeout = 5000');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        avatar TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        content_html TEXT NOT NULL,
        content_text TEXT NOT NULL,
        x REAL NOT NULL,
        y REAL NOT NULL,
        rotation REAL NOT NULL DEFAULT 0,
        color_key TEXT NOT NULL DEFAULT 'yellow',
        sentiment TEXT NOT NULL DEFAULT 'neutral',
        sentiment_score REAL NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        version INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS likes (
        note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (note_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_notes_created ON notes(created_at);
      CREATE INDEX IF NOT EXISTS idx_likes_note ON likes(note_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
    `);
  }

  close(): void {
    this.db.close();
  }

  // ---------------------------------------------------------------- users
  countUsers(): number {
    return (this.db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
  }

  createUser(input: { id: string; email: string; name: string; avatar: string; passwordHash: string }): AuthedUser {
    const now = Date.now();
    this.db
      .prepare('INSERT INTO users (id, email, name, avatar, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(input.id, input.email.toLowerCase(), input.name, input.avatar, input.passwordHash, now);
    return { id: input.id, email: input.email.toLowerCase(), name: input.name, avatar: input.avatar };
  }

  findUserByEmail(email: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as UserRow | undefined;
  }

  findUserById(id: string): AuthedUser | undefined {
    const row = this.db.prepare('SELECT id, email, name, avatar FROM users WHERE id = ?').get(id) as
      | AuthedUser
      | undefined;
    return row;
  }

  listUsers(): PublicUser[] {
    return this.db.prepare('SELECT id, name, avatar FROM users ORDER BY created_at ASC').all() as PublicUser[];
  }

  // ---------------------------------------------------------------- sessions
  createSession(tokenHash: string, userId: string, expiresAt: number): void {
    this.db
      .prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .run(tokenHash, userId, Date.now(), expiresAt);
  }

  findSession(tokenHash: string): SessionLookup | undefined {
    const row = this.db
      .prepare(
        `SELECT s.expires_at, u.id, u.email, u.name, u.avatar
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`,
      )
      .get(tokenHash) as
      | { expires_at: number; id: string; email: string; name: string; avatar: string }
      | undefined;
    if (!row) return undefined;
    if (row.expires_at <= Date.now()) {
      this.deleteSession(tokenHash);
      return undefined;
    }
    return {
      user: { id: row.id, email: row.email, name: row.name, avatar: row.avatar },
      expiresAt: row.expires_at,
    };
  }

  deleteSession(tokenHash: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  purgeExpiredSessions(): void {
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  }

  // ---------------------------------------------------------------- notes
  listNotes(viewerId: string | null): NoteView[] {
    const rows = this.db
      .prepare(`${NOTE_SELECT} ORDER BY n.created_at ASC, n.id ASC`)
      .all({ viewer: viewerId ?? '' }) as NoteRow[];
    return rows.map((row) => this.toNoteView(row));
  }

  getNote(id: string, viewerId: string | null): NoteView | undefined {
    const row = this.db.prepare(`${NOTE_SELECT} WHERE n.id = @id`).get({ id, viewer: viewerId ?? '' }) as
      | NoteRow
      | undefined;
    return row ? this.toNoteView(row) : undefined;
  }

  getNoteAuthor(id: string): string | undefined {
    const row = this.db.prepare('SELECT author_id FROM notes WHERE id = ?').get(id) as
      | { author_id: string }
      | undefined;
    return row?.author_id;
  }

  createNote(input: CreateNoteInput): NoteView {
    const id = randomUUID();
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO notes
          (id, author_id, content_html, content_text, x, y, rotation, color_key, sentiment, sentiment_score, created_at, updated_at, version)
         VALUES (@id, @authorId, @contentHtml, @contentText, @x, @y, @rotation, @colorKey, @sentiment, @sentimentScore, @now, @now, 1)`,
      )
      .run({ ...input, id, now });
    return this.getNote(id, input.authorId)!;
  }

  updateNoteContent(
    id: string,
    input: { contentHtml: string; contentText: string; sentiment: Sentiment; sentimentScore: number; colorKey: ColorKey },
    viewerId: string,
  ): NoteView {
    this.db
      .prepare(
        `UPDATE notes SET content_html = @contentHtml, content_text = @contentText, sentiment = @sentiment,
          sentiment_score = @sentimentScore, color_key = @colorKey, updated_at = @now, version = version + 1
         WHERE id = @id`,
      )
      .run({ ...input, id, now: Date.now() });
    return this.getNote(id, viewerId)!;
  }

  moveNote(id: string, x: number, y: number, rotation: number, viewerId: string): NoteView {
    this.db
      .prepare('UPDATE notes SET x = ?, y = ?, rotation = ?, updated_at = ?, version = version + 1 WHERE id = ?')
      .run(x, y, rotation, Date.now(), id);
    return this.getNote(id, viewerId)!;
  }

  toggleLike(noteId: string, userId: string, liked: boolean): number {
    if (liked) {
      this.db
        .prepare('INSERT OR IGNORE INTO likes (note_id, user_id, created_at) VALUES (?, ?, ?)')
        .run(noteId, userId, Date.now());
    } else {
      this.db.prepare('DELETE FROM likes WHERE note_id = ? AND user_id = ?').run(noteId, userId);
    }
    const row = this.db.prepare('SELECT COUNT(*) AS c FROM likes WHERE note_id = ?').get(noteId) as { c: number };
    return row.c;
  }

  private toNoteView(row: NoteRow): NoteView {
    return {
      id: row.id,
      author: { id: row.author_id, name: row.author_name, avatar: row.author_avatar },
      contentHtml: row.content_html,
      x: row.x,
      y: row.y,
      rotation: row.rotation,
      colorKey: row.color_key,
      sentiment: row.sentiment,
      sentimentScore: row.sentiment_score,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      likeCount: row.like_count,
      likedByMe: row.liked === 1,
    };
  }
}

export { NOTE_SELECT };
