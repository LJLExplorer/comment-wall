import { describe, expect, it } from 'vitest';
import { analyzeSentiment } from '../src/sentiment';

describe('analyzeSentiment', () => {
  it('识别正面评论', () => {
    const result = analyzeSentiment('感谢公司在休息区增设的静音舱，幸福感提升了很多，真的很好用。');
    expect(result.sentiment).toBe('positive');
    expect(result.score).toBeGreaterThan(0);
  });

  it('识别负面评论', () => {
    const result = analyzeSentiment('部门出现了很严重的表演性加班风气，消耗了大家的耐心，核心效率越来越低。');
    expect(result.sentiment).toBe('negative');
    expect(result.score).toBeLessThan(0);
  });

  it('中性建议保持中性', () => {
    const result = analyzeSentiment('建议在每层茶水间补充一次性纸杯和茶包。');
    expect(result.sentiment).toBe('neutral');
    expect(result.score).toBe(0);
  });

  it('否定词翻转情绪', () => {
    expect(analyzeSentiment('这个流程真的不满意').sentiment).toBe('negative');
    expect(analyzeSentiment('这次改版没有让人失望，很满意').sentiment).toBe('positive');
  });

  it('整体正向的吐槽不会被单个负面词带偏', () => {
    const result = analyzeSentiment(
      '点赞这次新上行的财务审批系统！以前报销流程简直是职场黑洞，现在一键提交、进度透明，平均打款时间缩短了一半，建议全公司推广。',
    );
    expect(result.sentiment).toBe('positive');
  });

  it('空文本视为中性', () => {
    expect(analyzeSentiment('   ')).toEqual({ sentiment: 'neutral', score: 0, positiveHits: 0, negativeHits: 0 });
  });
});
