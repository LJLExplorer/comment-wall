import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Store } from '../src/db';
import { seedDemoData } from '../src/seed';
import { NoteError, createNote, moveNote, normalizePosition, toggleLike, updateNote } from '../src/note-service';
import type { AuthedUser } from '../src/types';

let store: Store | null = null;

afterEach(() => {
  store?.close();
  store = null;
});

function userByEmail(db: Store, email: string): AuthedUser {
  const row = db.findUserByEmail(email);
  if (!row) throw new Error(`missing user ${email}`);
  return { id: row.id, email: row.email, name: row.name, avatar: row.avatar };
}

describe('notes service', () => {
  it('种子数据包含三种情绪，首条正向评论被判为正面', () => {
    store = new Store(':memory:');
    seedDemoData(store);
    const notes = store.listNotes(null);
    expect(notes).toHaveLength(10);
    expect(new Set(notes.map((note) => note.sentiment))).toEqual(new Set(['positive', 'negative', 'neutral']));
    const first = notes.find((note) => note.contentHtml.includes('财务审批系统'));
    expect(first?.sentiment).toBe('positive');
  });

  it('发表评论会清洗 HTML、分析情绪并夹取坐标', () => {
    store = new Store(':memory:');
    seedDemoData(store);
    const user = userByEmail(store, 'coolchenfgeng@gmail.com');

    const note = createNote(store, user, {
      contentHtml: '<p>感谢静音舱，<b>幸福感</b>提升很多</p><script>alert(1)</script>',
      x: -100,
      y: 5000,
    });

    expect(note.contentHtml).not.toContain('<script');
    expect(note.sentiment).toBe('positive');
    expect(note.x).toBeGreaterThanOrEqual(0);
    expect(note.y).toBeLessThanOrEqual(1010);
    expect(store.listNotes(user.id)).toHaveLength(11);
  });

  it('只能编辑与拖动自己的评论', () => {
    store = new Store(':memory:');
    seedDemoData(store);
    const author = userByEmail(store, 'coolchenfgeng@gmail.com');
    const other = userByEmail(store, 'zhaoxin@talon.com');

    const note = createNote(store, author, { contentHtml: '<p>我的建议</p>', x: 100, y: 100 });

    expect(() => updateNote(store!, other, { id: note.id, contentHtml: '<p>改你的</p>' })).toThrowError(NoteError);
    expect(() => moveNote(store!, other, { id: note.id, x: 200, y: 200, rotation: 0 })).toThrowError(NoteError);

    const updated = updateNote(store, author, { id: note.id, contentHtml: '<p>感谢团队，这次改进真的很棒</p>' });
    expect(updated.contentHtml).toContain('感谢团队');
    expect(updated.sentiment).toBe('positive');
    expect(updated.updatedAt).toBeGreaterThanOrEqual(note.updatedAt);

    const moved = moveNote(store, author, { id: note.id, x: 600, y: 300, rotation: 3 });
    expect(moved.x).toBe(600);
    expect(moved.y).toBe(300);
  });

  it('不能给自己点赞，点赞可切换且计数正确', () => {
    store = new Store(':memory:');
    seedDemoData(store);
    const author = userByEmail(store, 'coolchenfgeng@gmail.com');
    const other = userByEmail(store, 'zhaoxin@talon.com');
    const note = createNote(store, author, { contentHtml: '<p>测试点赞</p>', x: 100, y: 100 });

    expect(() => toggleLike(store!, author, { id: note.id, liked: true })).toThrowError(NoteError);
    expect(toggleLike(store, other, { id: note.id, liked: true }).count).toBe(1);
    expect(toggleLike(store, other, { id: note.id, liked: false }).count).toBe(0);
  });

  it('坐标会夹取在画布可见范围内', () => {
    const pos = normalizePosition(99999, 99999);
    expect(pos.x).toBeLessThanOrEqual(1740 - 320 - 24);
    expect(pos.y).toBeLessThanOrEqual(1010 - 280 - 24);
  });

  it('数据写入 SQLite 后重新打开仍存在', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comment-wall-'));
    const file = path.join(dir, 'test.db');
    const first = new Store(file);
    seedDemoData(first);
    const user = userByEmail(first, 'coolchenfgeng@gmail.com');
    createNote(first, user, { contentHtml: '<p>持久化测试</p>', x: 120, y: 160 });
    first.close();

    const second = new Store(file);
    const notes = second.listNotes(null);
    expect(notes.some((note) => note.contentHtml.includes('持久化测试'))).toBe(true);
    second.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
