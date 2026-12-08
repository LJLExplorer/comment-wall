import http from 'node:http';
import { Server } from 'socket.io';
import { config } from './config';
import { Store } from './db';
import { seedDemoData, seedInfo } from './seed';
import { createApp } from './app';
import { attachRealtime } from './realtime';

const store = new Store(config.dbPath);
store.purgeExpiredSessions();
const seeded = config.seedDemo ? seedDemoData(store) : false;

const app = createApp(store);
const server = http.createServer(app);

const allowedOrigins = (process.env.ALLOWED_ORIGIN ?? '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const io = new Server(server, {
  maxHttpBufferSize: 512 * 1024,
  cors: {
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  },
});

attachRealtime(io, store);

server.listen(config.port, () => {
  console.log(`\n  实时评论墙已启动：http://localhost:${config.port}`);
  console.log(`  模式：${config.isProd ? 'production' : 'development'}　数据库：${config.dbPath}`);
  if (seeded) {
    console.log(`  已写入演示数据：${seedInfo.users.length} 个账号，初始密码 ${seedInfo.password}`);
    console.log(`  演示账号：${seedInfo.users.map((u) => u.email).join(' / ')}`);
  }
  console.log('');
});

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[server] 收到 ${signal}，正在优雅关闭…`);
  io.close();
  server.close(() => {
    store.close();
    process.exit(0);
  });
  setTimeout(() => {
    store.close();
    process.exit(1);
  }, 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('[server] unhandledRejection:', reason);
});
