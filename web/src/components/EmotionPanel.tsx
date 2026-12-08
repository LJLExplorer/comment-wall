import { useState } from 'react';
import type { PaletteMode, Sentiment } from '../types';
import { percent } from '../lib/format';
import { CollapseIcon, SparkleIcon } from './Icons';

interface EmotionPanelProps {
  counts: Record<Sentiment, number>;
  total: number;
  palette: PaletteMode;
  onPaletteChange: (mode: PaletteMode) => void;
  highlight: Sentiment | null;
  onHighlight: (sentiment: Sentiment | null) => void;
  organized: boolean;
  onToggleOrganize: () => void;
}

const ROWS: Array<{ key: Sentiment; color: string; label: string }> = [
  { key: 'positive', color: '#2f9e63', label: '正面' },
  { key: 'neutral', color: '#9a9cab', label: '中性' },
  { key: 'negative', color: '#d94a5f', label: '负面' },
];

const RADIUS = 38;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function EmotionPanel({
  counts,
  total,
  palette,
  onPaletteChange,
  highlight,
  onHighlight,
  organized,
  onToggleOrganize,
}: EmotionPanelProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <button type="button" className="emotion-collapsed" onClick={() => setCollapsed(false)}>
        <span className="emotion-collapsed__dot" />
        情绪概览
        <strong>{total}</strong>
      </button>
    );
  }

  let offset = 0;

  return (
    <section className="emotion-panel" aria-label="情绪概览">
      <header className="emotion-panel__head">
        <div>
          <h2>情绪概览</h2>
          <p>共 {total} 条建议</p>
        </div>
        <button type="button" className="icon-button" onClick={() => setCollapsed(true)} aria-label="收起情绪概览">
          <CollapseIcon size={18} />
        </button>
      </header>

      <div className="emotion-panel__chart">
        <svg viewBox="0 0 100 100" role="img" aria-label="情绪占比环形图">
          <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="#ececf1" strokeWidth="10" />
          {ROWS.map((row) => {
            const value = total > 0 ? counts[row.key] / total : 0;
            const dash = value * CIRCUMFERENCE;
            const currentOffset = offset;
            offset += dash;
            if (dash <= 0) return null;
            return (
              <circle
                key={row.key}
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke={row.color}
                strokeWidth="10"
                strokeDasharray={`${dash} ${CIRCUMFERENCE - dash}`}
                strokeDashoffset={-currentOffset}
                transform="rotate(-90 50 50)"
                strokeLinecap="butt"
              />
            );
          })}
        </svg>
        <div className="emotion-panel__center">
          <strong>{total}</strong>
          <span>条</span>
        </div>
      </div>

      <ul className="emotion-legend">
        {ROWS.map((row) => {
          const active = highlight === row.key;
          return (
            <li key={row.key}>
              <button
                type="button"
                className={`emotion-legend__row ${active ? 'is-active' : ''}`}
                onClick={() => onHighlight(active ? null : row.key)}
              >
                <span className="emotion-legend__dot" style={{ background: row.color }} />
                <span className="emotion-legend__label">{row.label}</span>
                <span className="emotion-legend__count">{counts[row.key]}</span>
                <span className="emotion-legend__pct">{percent(counts[row.key], total)}%</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="emotion-panel__switch">
        <span>
          情绪着色
          <small>{palette === 'emotion' ? '负面红 · 正面绿 · 中性灰' : 'Figma 经典马卡龙'}</small>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={palette === 'emotion'}
          className={`switch ${palette === 'emotion' ? 'is-on' : ''}`}
          onClick={() => onPaletteChange(palette === 'emotion' ? 'classic' : 'emotion')}
        >
          <span />
        </button>
      </div>

      <button type="button" className={`emotion-panel__organize ${organized ? 'is-active' : ''}`} onClick={onToggleOrganize}>
        <SparkleIcon size={16} />
        {organized ? '退出智能整理' : '按情绪智能整理'}
      </button>
    </section>
  );
}
