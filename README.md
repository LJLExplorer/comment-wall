# 实时评论墙 · Real-time Comment Wall

鹰眼智能 2027 校园招聘代码考核交付。画布形态的实时评论墙：点击画布任意位置留下贴纸建议，所有人的画板实时同步；支持登录、在线列表、点赞、拖动、编辑，并在基础需求之上完成「情绪自动着色 / 情绪概览 / 按情绪智能整理」三个拓展需求。

- 前端：React 19 + Vite + TypeScript + 手写 CSS（还原 Figma）
- 后端：Node.js 22 + Express 4 + Socket.IO 4 + SQLite（better-sqlite3）
- 部署：单进程 / 单容器，Docker Compose 一键启动

## 界面预览

| 实时评论墙（情绪着色，默认） | 发表建议 |
| --- | --- |
| ![实时评论墙](docs/screenshots/wall-emotion.png) | ![发表建议](docs/screenshots/compose.png) |

| 智能整理（按情绪归类） | 登录 / 注册 |
| --- | --- |
| ![智能整理](docs/screenshots/organize.png) | ![登录](docs/screenshots/login.png) |

> 经典马卡龙配色（Figma 原视觉）见 [docs/screenshots/wall-classic.png](docs/screenshots/wall-classic.png)；注册弹窗见 [docs/screenshots/register.png](docs/screenshots/register.png)。更多设计细节见 [docs/DESIGN.md](docs/DESIGN.md)。

## 功能清单

### 基础需求

- **登录后操作**：访客可以浏览墙和在线状态；新增、编辑、点赞、拖动都会要求登录，登录成功后自动续做被拦截的操作（发表/点赞）。
- **左侧在线列表**：基于 Socket.IO 真实连接，头像 + 绿色在线点；当前用户固定在最底部。
- **点击画布发表**：任意模式下单击空白画布，在点击位置生成贴纸；弹窗支持加粗、斜体、下划线、删除线、有序/无序列表。
- **全员实时同步**：新贴纸、内容修改、拖动中间态、最终位置、点赞数都会广播；拖动中间态不落库，松手才持久化。
- **数据持久化**：SQLite WAL 模式，备注/点赞/会话/用户全部入库，刷新和服务重启后一致。
- **底部三个操作**：`+ 新增`、`光标 点赞`、`手形 拖动`；当前模式高亮，另加「智能整理」按钮。
- **权限模型**：服务端校验所有权，只能修改/拖动自己的贴纸；可以点赞别人的贴纸，不能给自己点赞。

### 拓展需求

- **情绪自动着色**：内置中文情绪词典（正向/负向/否定/程度副词），正面 → 绿色、负面 → 红色、中性 → 浅灰；可一键切换回 Figma 马卡龙经典配色。
- **情绪概览**：右下角环形图 + 三类数量/占比，随实时事件增量更新；点击图例可高亮对应贴纸。
- **智能整理**：按正面 / 中性 / 负面三列归类，列头显示数量与占比；实时新增的评论会自动进入对应列。

## 快速开始

要求 Node.js **>= 20.19**（开发使用 22.x）。

```bash
npm ci --legacy-peer-deps
npm run dev
```

打开 <http://localhost:5173>。首次启动会在 `data/comment-wall.db` 写入 8 个演示账号和 10 条初始评论。

生产模式（单进程，Express 同时托管静态资源和 WebSocket）：

```bash
npm run build
npm start
# http://localhost:3000
```

## 演示账号

密码统一为 `123456`：

| 账号 | 昵称 |
| --- | --- |
| `coolchenfgeng@gmail.com` | 成枫（Figma 原型同款账号） |
| `zhaoxin@talon.com` | 赵欣 |
| `wangmeili@talon.com` | 王美丽 |
| `wuchangshuo@talon.com` | 吴昌硕 |
| `dongqichang@talon.com` | 董其昌 |
| `cuixiaolin@talon.com` | 崔晓琳 |
| `liuxin@talon.com` | 刘欣 |
| `mazhihui@talon.com` | 马志辉 |

多端实时演示：用两个浏览器（或一个普通窗口 + 一个无痕窗口）分别登录不同账号，在 A 发贴/拖动/点赞，B 无需刷新即可看到；左侧在线头像也会实时出现。同账号多标签页同样可以协作。

重置演示数据：

```bash
npm run db:reset
```

## 交互说明

| 操作 | 方式 |
| --- | --- |
| 发表建议 | 默认「+」模式，点击画布空白处 → 填写 → 马上发表 |
| 点赞 / 取消点赞 | 点击贴纸右下角爱心；或切到「光标」模式后点击贴纸 |
| 拖动贴纸 | 切到「手形」模式，按住自己的贴纸拖动；别人的贴纸不可拖 |
| 编辑自己的贴纸 | 双击自己的贴纸，或悬停后点右上角铅笔 |
| 情绪概览 | 右下角卡片；点击图例高亮，开关切换情绪/经典配色，可收起 |
| 智能整理 | 底部工具栏星标按钮 / 概览卡片底部按钮；右上角 × 退出 |
| 未登录 | 任意写操作会弹出登录框，登录后自动继续（5 分钟内） |

## 架构

```
Browser (React 19 + Vite)
  ├── REST  /api/auth/*   /api/state   /api/health
  └── WS    Socket.IO     presence / note:create / note:update
                          note:drag / note:move / note:like
                │
        Express 4 + Socket.IO 4（Node 22 + TypeScript，tsx 运行）
                │
        better-sqlite3（WAL）  data/comment-wall.db
```

- 固定世界坐标 `1740 × 1010`，客户端等比缩放，保证不同窗口大小下所有人看到的相对位置一致。
- 服务端是唯一事实来源：客户端乐观更新，ack 失败回滚；断线重连后重新拉取 `/api/state` 对齐。
- 拖动：每 50ms 广播 `note:drag`（不写库，独立限流配额），松手 `note:move` 落库并广播最终位置。

### 数据表

| 表 | 说明 |
| --- | --- |
| `users` | 邮箱、昵称、头像、bcrypt 密码哈希 |
| `sessions` | 只存 token 的 sha256，7 天过期 |
| `notes` | 富文本、纯文本、坐标、旋转、配色、情绪、时间、版本 |
| `likes` | `(note_id, user_id)` 联合主键，天然幂等 |

### 实时事件

| 方向 | 事件 | 说明 |
| --- | --- | --- |
| C→S | `note:create` | 发表；服务端清洗 HTML、分析情绪、落库、广播 |
| C→S | `note:update` | 编辑；仅作者 |
| C→S | `note:drag` | 拖动中广播，不落库 |
| C→S | `note:move` | 松手落库；仅作者 |
| C→S | `note:like` | 切换点赞；不能给自己点赞 |
| S→C | `note:created` / `note:updated` / `note:dragging` / `note:moved` / `note:liked` | 全员同步 |
| S→C | `presence:list` | 在线用户列表 |

所有写事件都返回 ack：`{ok:true,...}` 或 `{ok:false,error:{code,message}}`。

## 情绪分析

- 位置：`server/src/sentiment.ts`。
- 正向词约 100 个、负向词约 110 个，配合否定词（不/没/未/非…）与程度副词（很/非常/尤其…）。
- 得分按命中词归一化到 `[-1, 1]`，`> 0.15` 正面、`< -0.15` 负面，否则中性。
- 纯本地计算，不依赖任何外部 API；示例文案的情绪分布为正面 3 / 中性 2 / 负面 5。

## 工程与安全

- TypeScript strict；服务端 zod 校验；统一错误结构；优雅关闭。
- 密码 bcrypt（cost 10）；会话 token 只存哈希；Cookie `httpOnly` + `SameSite=Lax`，生产可开 `Secure`。
- 富文本白名单清洗（`sanitize-html`），防 XSS；坐标/旋转/长度服务端夹取。
- 登录/注册限流 20 次/分钟/IP；Socket 普通写事件 30 次/10 秒、拖动 80 次/10 秒。
- `helmet` 安全头、同源部署、可选 `ALLOWED_ORIGIN` 白名单。

## 测试

```bash
npm test        # 20 个用例：情绪、鉴权、评论服务、Socket.IO 实时链路
npm run typecheck
```

覆盖点：情绪三分类与否定/整体倾向、注册登录/重复邮箱/错误密码、所有权校验、点赞切换、坐标夹取、SQLite 重开持久化、双端实时创建/拖动/点赞、访客只读。

## Docker

```bash
docker compose up --build
# http://localhost:3000
```

- 数据持久化在 `./data`，首次启动自动 seed。
- HTTPS 反向代理场景请设置 `COOKIE_SECURE=true`，并把站点 origin 写入 `ALLOWED_ORIGIN`。
- 环境变量见 `.env.example`。

## 目录结构

```
comment-wall/
├── server/
│   ├── src/
│   │   ├── index.ts          # 启动、Socket.IO、优雅关闭
│   │   ├── app.ts            # Express 装配、静态托管
│   │   ├── db.ts             # SQLite schema / 仓储
│   │   ├── auth.ts           # 注册、登录、会话
│   │   ├── note-service.ts   # 评论领域逻辑（所有权、坐标、情绪）
│   │   ├── realtime.ts       # Socket.IO 事件、在线状态、限流
│   │   ├── sentiment.ts      # 中文情绪词典
│   │   ├── sanitize.ts       # 富文本白名单
│   │   └── seed.ts           # 演示账号与初始评论
│   └── test/                 # Vitest + Supertest + socket.io-client
├── web/
│   ├── src/components/       # Sidebar / Canvas / NoteCard / Toolbar / 弹窗 / 概览
│   ├── src/lib/              # API、Socket ack、坐标与格式化
│   ├── src/styles.css        # Figma 还原样式
│   └── public/avatars/       # 从 Figma 资源提取的头像
├── docs/screenshots/
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

## 视觉还原说明

- 原型来自 `Figma-Prototype-Real-time-Comment-Wall_Falconix_Campus2026.fig`，已离线解码为 7 个画板并提取尺寸、配色、字号、胶带/阴影/旋转等规格（见交付文档 `context.md#视觉基准`）。
- 侧栏 72px、点阵画布、贴纸 320px + 半透明胶带 + ±6° 旋转、底部白色胶囊工具栏、登录/发表弹窗均按原型还原。
- 默认开启情绪着色以直接展示拓展效果；切换开关即可回到原型马卡龙配色（`docs/screenshots/wall-classic.png`）。
- 头像直接复用原型内资源。

## 已知边界

- 单面墙、单房间，不做多画板/多租户；不支持附件、回复、@提醒。
- 固定世界坐标，极端窗口比例下会等比缩放并留白，不做自由缩放/平移。
- 情绪分析是词典规则模型，对反讽/复杂转折不如大模型，但零成本、可离线、可解释。
- 在线态以 WebSocket 连接为准，同一账号多标签页会合并为一个在线用户。
