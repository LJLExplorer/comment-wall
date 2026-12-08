# 设计说明 — 实时评论墙

## 1. 目标

在一面固定尺寸的画布上，让分布在不同地点的员工实时发表、阅读、点赞和整理建议。访客可以围观；任何写操作都需要登录；所有客户端看到同一份状态，数据落库。

## 2. 关键决策

| 决策 | 选择 | 理由 |
| --- | --- | --- |
| 实时通道 | Socket.IO | 自动重连、房间/ack、浏览器兼容好，单进程足够 |
| 存储 | SQLite（WAL） | 零外部服务、单文件持久化、演示/部署简单；写操作短小，单进程足够 |
| 坐标模型 | 固定世界 `1740×1010`，客户端等比缩放 | 不同分辨率下所有人看到的相对位置一致，避免按人归一化带来的漂移 |
| 拖动同步 | 中间态 `note:drag` 不落库 + 松手 `note:move` 落库 | 兼顾实时手感与写放大；中间态走独立限流 |
| 富文本 | contenteditable + 服务端白名单清洗 | 满足 Figma 的格式工具栏，同时防 XSS |
| 情绪分析 | 本地中文词典 + 否定/程度修饰 | 离线、零成本、可解释；对考核场景足够 |
| 配色 | 默认情绪色，保留经典马卡龙开关 | 直接展示拓展效果，同时保留 Figma 原视觉 |
| 鉴权 | opaque token + DB 存 sha256 + httpOnly Cookie | 可服务端撤销、无需 JWT 密钥管理 |

## 3. 架构

```
React 19 + Vite (web/)
  ├── REST  /api/auth/*  /api/state  /api/health
  └── WS    Socket.IO（presence / note:*）
                │
Express 4 + Socket.IO 4（server/，tsx 运行 TS）
                │
better-sqlite3 (WAL) data/comment-wall.db
```

生产环境由 Express 托管 `server/public` 的构建产物，单端口同时提供页面、REST 与 WebSocket。

## 4. 数据模型

```sql
users(id, email UNIQUE, name, avatar, password_hash, created_at)
sessions(token_hash PK, user_id, created_at, expires_at)
notes(id, author_id, content_html, content_text, x, y, rotation,
      color_key, sentiment, sentiment_score, created_at, updated_at, version)
likes(note_id, user_id, created_at, PRIMARY KEY(note_id, user_id))
```

- 点赞用联合主键保证幂等。
- `content_text` 用于长度校验和情绪分析，避免反复剥离 HTML。
- `version` 仅用于观测写入次数，冲突策略为最后写入胜出。
- 启动时 `CREATE TABLE IF NOT EXISTS`，首次启动 seed 8 个用户 + 10 条评论。

## 5. 实时契约

客户端 → 服务端（均带 ack）：

| 事件 | Payload | 权限 |
| --- | --- | --- |
| `note:create` | `{contentHtml,x,y}` | 登录 |
| `note:update` | `{id,contentHtml}` | 作者 |
| `note:drag` | `{id,x,y}` | 作者；不落库 |
| `note:move` | `{id,x,y,rotation}` | 作者；落库 |
| `note:like` | `{id,liked}` | 登录且非作者 |

服务端 → 全员：`note:created`、`note:updated`、`note:dragging`、`note:moved`、`note:liked`、`presence:list`。

Ack 统一为：

```ts
{ ok: true, ... } | { ok: false, error: { code, message } }
```

错误码：`AUTH_REQUIRED`、`FORBIDDEN`、`NOT_FOUND`、`SELF_LIKE`、`EMPTY_CONTENT`、`CONTENT_TOO_LONG`、`RATE_LIMITED`、`INVALID_INPUT`、`INTERNAL_ERROR`。

## 6. 情绪分析与着色

- 词典：正向约 100 词、负向约 110 词，否定词（不/没/未/非/难以…）与程度副词（很/非常/尤其…）。
- 计分：`(正向权重 - 负向权重) / 命中总数`，夹取到 `[-1,1]`；阈值 `±0.15`。
- 颜色：正面 `#DFF6E6`、负面 `#FDE0E4`、中性 `#EEEEF2`；胶带色对应加深。
- 经典模式：`color_key` 映射 Figma 马卡龙五色（粉/绿/紫/黄/蓝）。
- 概览：SVG 环形图按三类占比绘制，点击图例可弱化其他贴纸。
- 智能整理：三列滚动视图，按情绪过滤；新增/编辑后自动重新归类。

## 7. 交互与视觉

- 侧栏 72px；点阵画布；贴纸 320px、圆角 11px、顶部半透明胶带、随机 ±6° 旋转、柔和投影。
- 贴纸底部：32px 头像、昵称/时间、爱心计数（已赞红色）。
- 顶部：`共反馈 N 条建议`、`YYYY-MM-DD HH:mm:ss 已同步`、注册/登录或用户菜单。
- 底部：`发表建议` 提示 + 白色胶囊工具栏（新增/点赞/拖动/智能整理）。
- 弹窗：发表 600×428，登录 382 宽，蓝色主按钮 `#1677FF`，错误红框 + 提示。
- 空白点击在任意模式都会打开发表弹窗；点击已有贴纸不会误触发表。

## 8. 权限与安全

- 服务端所有权校验，前端只做体验层限制。
- 密码 bcrypt cost 10；会话 token 仅存哈希；Cookie httpOnly + SameSite=Lax，可配 Secure。
- 富文本白名单（b/strong/i/em/u/s/ul/ol/li/br/p/div），服务端 sanitize-html。
- 坐标/旋转/长度服务端夹取；zod 校验；登录/注册与 Socket 写事件限流。
- helmet 安全头；同源部署；可用 `ALLOWED_ORIGIN` 限制 Socket 来源。

## 9. 验收路径

1. 两个浏览器登录不同账号，A 发贴/拖动/点赞，B 无需刷新可见。
2. 刷新与重启服务后数据一致。
3. 访客写操作被拦截并弹登录，登录后自动续做。
4. 非作者无法编辑/拖动；自赞被拒绝。
5. 情绪颜色、概览占比、智能整理三列实时正确。
6. `npm test` / `npm run typecheck` / `npm run build` 全绿；`docker compose up` 可启动。
