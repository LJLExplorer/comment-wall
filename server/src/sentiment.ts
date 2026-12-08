import type { Sentiment } from './types';

/**
 * 轻量中文情绪分析：本地词典 + 否定/程度修饰，不依赖任何外部服务。
 * 输出 score ∈ [-1, 1]，按命中词比例归一，避免长文本天然占优。
 */

const POSITIVE = [
  '点赞', '感谢', '感恩', '有用', '好用', '提升', '幸福', '幸福满满', '鼓励', '支持',
  '满意', '喜欢', '认可', '公平', '透明', '高效', '顺畅', '方便', '便捷', '贴心',
  '温暖', '成长', '进步', '优秀', '专业', '清晰', '合理', '放心', '舒心', '开心',
  '愉快', '期待', '值得', '推荐', '给力', '惊喜', '舒适', '干净', '整洁', '省时',
  '省心', '收获', '受益', '鼓舞', '振奋', '包容', '开放', '公正', '兑现', '落地',
  '有效', '实用', '到位', '周到', '细致', '人性化', '有温度', '关怀', '坦诚', '直面',
  '底气', '尊重', '灵活', '稳定', '靠谱', '靠谱', '棒', '很好', '不错', '赞',
  '暖心', '守护', '照顾', '体谅', '倾听', '改进', '优化', '值得肯定', '松了口气',
  '透明', '透明化', '缩短', '推广', '一键', '省事', '减负', '提效', '顺畅',
];

const NEGATIVE = [
  '黑洞', '严重', '表演性', '加班', '消耗', '降低', '过时', '沟通成本', '极高', '自证清白',
  '越来越慢', '倒挂', '留不住', '骨干流失', '紧密', '密闭', '犯困', '理论化', '大话', '套话',
  '形式主义', '繁琐', '拖延', '甩锅', '内耗', '焦虑', '压力', '失望', '不满', '抱怨',
  '吐槽', '差', '烂', '糟', '难', '累', '烦', '慢', '贵', '乱',
  '复杂', '不公平', '不透明', '不尊重', '不合理', '不专业', '不清晰', '不靠谱', '难用', '卡顿',
  '崩溃', '漏洞', '风险', '隐患', '浪费', '折腾', '无语', '离谱', '敷衍', '冷漠',
  '压抑', '疲惫', '寒心', '挫败', '担忧', '质疑', '争议', '冲突', '矛盾', '混乱',
  '臃肿', '死板', '苛刻', '偏袒', '画饼', '空话', '无效', '低效', '内卷', '表演',
  '流失', '难留', '降低效率', '效率低', '成本高', '不敢', '没人', '忍受', '煎熬',
];

const NEGATIONS = ['不', '没', '没有', '无', '未', '非', '别', '难以', '缺乏', '缺少'];
const INTENSIFIERS = ['非常', '特别', '十分', '格外', '极其', '相当', '真的', '实在', '太', '很', '更', '越来越', '尤其'];

function countHits(text: string, words: string[]): { hits: number; score: number } {
  let hits = 0;
  let score = 0;
  for (const word of words) {
    let from = 0;
    while (true) {
      const at = text.indexOf(word, from);
      if (at === -1) break;
      hits += 1;
      let weight = 1;
      const before = text.slice(Math.max(0, at - 4), at);
      if (INTENSIFIERS.some((w) => before.endsWith(w))) weight *= 1.5;
      if (NEGATIONS.some((w) => before.endsWith(w))) weight *= -1;
      score += weight;
      from = at + word.length;
    }
  }
  return { hits, score };
}

export interface SentimentResult {
  sentiment: Sentiment;
  score: number;
  positiveHits: number;
  negativeHits: number;
}

export function analyzeSentiment(input: string): SentimentResult {
  const text = (input || '').replace(/\s+/g, '');
  if (!text) return { sentiment: 'neutral', score: 0, positiveHits: 0, negativeHits: 0 };

  const pos = countHits(text, POSITIVE);
  const neg = countHits(text, NEGATIVE);
  const totalHits = pos.hits + neg.hits;
  if (totalHits === 0) {
    return { sentiment: 'neutral', score: 0, positiveHits: 0, negativeHits: 0 };
  }

  const raw = (pos.score - neg.score) / totalHits;
  const score = Math.max(-1, Math.min(1, Number(raw.toFixed(4))));
  let sentiment: Sentiment = 'neutral';
  if (score > 0.15) sentiment = 'positive';
  else if (score < -0.15) sentiment = 'negative';

  return { sentiment, score, positiveHits: pos.hits, negativeHits: neg.hits };
}

// 供测试与调参使用
export const lexicons = { POSITIVE, NEGATIVE, NEGATIONS, INTENSIFIERS };
