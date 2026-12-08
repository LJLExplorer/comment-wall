import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { Store } from './db';
import { analyzeSentiment } from './sentiment';
import { cleanHtml, plainText } from './sanitize';
import type { ColorKey } from './types';

const PASSWORD = '123456';

interface SeedUser {
  email: string;
  name: string;
  avatar: string;
}

const SEED_USERS: SeedUser[] = [
  { email: 'coolchenfgeng@gmail.com', name: '成枫', avatar: '/avatars/u1.png' },
  { email: 'zhaoxin@talon.com', name: '赵欣', avatar: '/avatars/u5.png' },
  { email: 'wangmeili@talon.com', name: '王美丽', avatar: '/avatars/u3.png' },
  { email: 'wuchangshuo@talon.com', name: '吴昌硕', avatar: '/avatars/u4.png' },
  { email: 'dongqichang@talon.com', name: '董其昌', avatar: '/avatars/u7.png' },
  { email: 'cuixiaolin@talon.com', name: '崔晓琳', avatar: '/avatars/u6.png' },
  { email: 'liuxin@talon.com', name: '刘欣', avatar: '/avatars/u8.png' },
  { email: 'mazhihui@talon.com', name: '马志辉', avatar: '/avatars/u2.png' },
];

interface SeedNote {
  authorEmail: string;
  text: string;
  x: number;
  y: number;
  rotation: number;
  colorKey: ColorKey;
  likes: number;
}

const SEED_NOTES: SeedNote[] = [
  {
    authorEmail: 'zhaoxin@talon.com',
    text: '点赞这次新上行的财务审批系统！以前报销流程简直是职场黑洞，现在手机上就能一键提交，进度透明化，平均打款时间缩短了一半。这种能实实在在减少无效内耗的工具升级，建议全公司推广。',
    x: 236,
    y: 196,
    rotation: -4,
    colorKey: 'pink',
    likes: 5,
  },
  {
    authorEmail: 'wangmeili@talon.com',
    text: '部门最近出现了很严重的表演性加班风气。领导不走没人敢走，哪怕手头工作已经做完了。这种靠时长来衡量产出的逻辑很过时，不仅消耗了大家的耐心，更降低了白天的核心效率。',
    x: 640,
    y: 246,
    rotation: 3,
    colorKey: 'green',
    likes: 2,
  },
  {
    authorEmail: 'wuchangshuo@talon.com',
    text: '目前业务侧和技术侧的沟通成本极高。每次遇到边界模糊的问题，第一反应不是如何解决，而是先自证清白。如果 KPI 里不加入协作维度的考评，项目推进只会越来越慢。',
    x: 940,
    y: 208,
    rotation: -2,
    colorKey: 'pink',
    likes: 10,
  },
  {
    authorEmail: 'zhaoxin@talon.com',
    text: '感谢公司在休息区增设的静音舱。这对我们这种需要深度思考的岗位太有用了。当开放式办公区太吵时，能有一个独立的小空间临时打个电话或赶个方案，极大地提升了幸福感。',
    x: 1256,
    y: 272,
    rotation: 3,
    colorKey: 'purple',
    likes: 2,
  },
  {
    authorEmail: 'wuchangshuo@talon.com',
    text: '最近公司规模扩大，工位排布变得非常紧密。虽然理解空间压力，但希望能优化一下通风系统，目前下午时段二氧化碳浓度体感偏高，容易导致员工犯困。',
    x: 206,
    y: 492,
    rotation: -3,
    colorKey: 'pink',
    likes: 10,
  },
  {
    authorEmail: 'cuixiaolin@talon.com',
    text: '领导层能直面员工关于业务缩减的质疑，这种坦诚的态度在这个阶段非常重要。知道了公司的难处和未来的具体策略，大家干起活来也更有底气。',
    x: 592,
    y: 512,
    rotation: 2,
    colorKey: 'yellow',
    likes: 1,
  },
  {
    authorEmail: 'dongqichang@talon.com',
    text: '很多老员工发现，新入职同事的倒挂现象比较明显。如果公司没有一套明确的调薪机制来对标市场水平，很难留住核心骨干，建议 HR 能给出一份更具说服力的职级薪酬矩阵。',
    x: 902,
    y: 518,
    rotation: -2,
    colorKey: 'blue',
    likes: 4,
  },
  {
    authorEmail: 'wuchangshuo@talon.com',
    text: '现在的内训频率很高，这点体现了公司对员工成长的重视。但课程内容有些过于理论化，建议多邀请一线实战派同事分享案例，减少一些大话、套话。',
    x: 1250,
    y: 524,
    rotation: 3,
    colorKey: 'yellow',
    likes: 10,
  },
  {
    authorEmail: 'liuxin@talon.com',
    text: '建议在每层茶水间固定补充一次性纸杯和茶包，目前下午经常用完，跑两层楼才能接到水。小事，但很影响工位体验。',
    x: 352,
    y: 748,
    rotation: 2,
    colorKey: 'green',
    likes: 3,
  },
  {
    authorEmail: 'mazhihui@talon.com',
    text: '希望周五下午的内部技术分享能固定成系列，每期留 10 分钟问答。现在临时约讲师，主题经常重复，听完记不住，也不好沉淀文档。',
    x: 1032,
    y: 772,
    rotation: -3,
    colorKey: 'purple',
    likes: 1,
  },
];

export function seedDemoData(store: Store): boolean {
  if (store.countUsers() > 0) return false;

  const passwordHash = bcrypt.hashSync(PASSWORD, 10);
  const usersByEmail = new Map<string, { id: string }>();

  for (const user of SEED_USERS) {
    const created = store.createUser({
      id: randomUUID(),
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      passwordHash,
    });
    usersByEmail.set(user.email, created);
  }

  for (const note of SEED_NOTES) {
    const author = usersByEmail.get(note.authorEmail)!;
    const html = cleanHtml(`<p>${note.text}</p>`);
    const text = plainText(html);
    const sentiment = analyzeSentiment(text);
    const created = store.createNote({
      authorId: author.id,
      contentHtml: html,
      contentText: text,
      x: note.x,
      y: note.y,
      rotation: note.rotation,
      colorKey: note.colorKey,
      sentiment: sentiment.sentiment,
      sentimentScore: sentiment.score,
    });

    let remaining = note.likes;
    for (const liker of SEED_USERS) {
      if (remaining <= 0) break;
      const likerUser = usersByEmail.get(liker.email)!;
      if (likerUser.id === author.id) continue;
      store.toggleLike(created.id, likerUser.id, true);
      remaining -= 1;
    }
  }

  return true;
}

export const seedInfo = { users: SEED_USERS, password: PASSWORD };
