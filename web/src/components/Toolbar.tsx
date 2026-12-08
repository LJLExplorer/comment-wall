import type { ToolMode } from '../types';
import { CursorIcon, HandIcon, PlusIcon, SparkleIcon } from './Icons';

interface ToolbarProps {
  mode: ToolMode;
  organized: boolean;
  onModeChange: (mode: ToolMode) => void;
  onToggleOrganize: () => void;
}

export function Toolbar({ mode, organized, onModeChange, onToggleOrganize }: ToolbarProps) {
  return (
    <div className="toolbar">
      {mode === 'add' && !organized && (
        <button type="button" className="toolbar__hint" onClick={() => onModeChange('add')}>
          发表建议
        </button>
      )}

      <div className="toolbar__bar" role="toolbar" aria-label="画布操作">
        <button
          type="button"
          className={`tool-button tool-button--primary ${mode === 'add' && !organized ? 'is-active' : ''}`}
          title="新增评论"
          aria-label="新增评论"
          aria-pressed={mode === 'add' && !organized}
          onClick={() => onModeChange('add')}
        >
          <PlusIcon size={20} />
        </button>

        <button
          type="button"
          className={`tool-button ${mode === 'like' && !organized ? 'is-active' : ''}`}
          title="点赞模式：点击贴纸点赞"
          aria-label="点赞模式"
          aria-pressed={mode === 'like' && !organized}
          onClick={() => onModeChange('like')}
        >
          <CursorIcon size={20} />
        </button>

        <button
          type="button"
          className={`tool-button ${mode === 'drag' && !organized ? 'is-active' : ''}`}
          title="拖动模式：拖动自己的贴纸"
          aria-label="拖动模式"
          aria-pressed={mode === 'drag' && !organized}
          onClick={() => onModeChange('drag')}
        >
          <HandIcon size={21} />
        </button>

        <span className="toolbar__sep" aria-hidden="true" />

        <button
          type="button"
          className={`tool-button ${organized ? 'is-active tool-button--sparkle' : ''}`}
          title={organized ? '退出智能整理' : '智能整理：按情绪归类'}
          aria-label="智能整理"
          aria-pressed={organized}
          onClick={onToggleOrganize}
        >
          <SparkleIcon size={20} />
        </button>
      </div>
    </div>
  );
}
