import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Store } from '../src/db';
import { createApp } from '../src/app';

let store: Store;

afterEach(() => {
  store?.close();
});

describe('auth API', () => {
  function makeApp() {
    store = new Store(':memory:');
    return createApp(store, { staticDir: null });
  }

  it('注册后自动登录，并能读取当前用户', async () => {
    const app = makeApp();
    const agent = request.agent(app);

    const register = await agent
      .post('/api/auth/register')
      .send({ email: 'Test@Example.com', password: '123456' })
      .expect(201);
    expect(register.body.user.email).toBe('test@example.com');
    expect(register.headers['set-cookie']?.[0]).toContain('cw_session=');

    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user.name).toBe('test');
  });

  it('重复邮箱注册返回 409', async () => {
    const app = makeApp();
    await request(app).post('/api/auth/register').send({ email: 'a@b.com', password: '123456' }).expect(201);
    const dup = await request(app).post('/api/auth/register').send({ email: 'a@b.com', password: '123456' }).expect(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('密码错误返回 Figma 同款文案', async () => {
    const app = makeApp();
    await request(app).post('/api/auth/register').send({ email: 'a@b.com', password: '123456' }).expect(201);
    const wrong = await request(app).post('/api/auth/login').send({ email: 'a@b.com', password: 'abcdef' }).expect(401);
    expect(wrong.body.error.message).toBe('账号密码错误！');
  });

  it('退出登录后会话失效', async () => {
    const app = makeApp();
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({ email: 'a@b.com', password: '123456' }).expect(201);
    await agent.post('/api/auth/logout').expect(200);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user).toBeNull();
  });

  it('未登录也能读取画布，但不能通过接口写评论', async () => {
    const app = makeApp();
    const state = await request(app).get('/api/state').expect(200);
    expect(state.body.notes).toEqual([]);
    expect(state.body.me).toBeNull();

    const notFound = await request(app).post('/api/notes').send({}).expect(404);
    expect(notFound.body.error.code).toBe('NOT_FOUND');
  });

  it('参数校验：短密码与非法邮箱被拒绝', async () => {
    const app = makeApp();
    const short = await request(app).post('/api/auth/register').send({ email: 'a@b.com', password: '123' }).expect(400);
    expect(short.body.error.code).toBe('INVALID_INPUT');
    const badEmail = await request(app).post('/api/auth/register').send({ email: 'nope', password: '123456' }).expect(400);
    expect(badEmail.body.error.code).toBe('INVALID_INPUT');
  });
});
