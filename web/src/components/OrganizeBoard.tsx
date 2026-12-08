import type { AuthedUser, Note, PaletteMode, Sentiment, ToolMode } from '../types';
import { percent } from '../lib/format';
import { NoteCard } from './NoteCard';
import { CloseIcon } from './Icons';

interface OrganizeBoardProps {
  notes: Note[];
  me: AuthedUser | null;
  mode: ToolMode;
  palette: PaletteMode;
  highlight: Sentiment | null;
  onLike: (note: Note) => void;
  onEdit: (note: Note) => void;
  onClose: () => void;
  onDrag: (id: string, x: number, y: number) => void;
  onMove: (note: Note, x: number, y: number, rotation: number) => void;
}

const COLUMNS: Array<{ key: Sentiment; label: string; color: string; hint: string }> = [
  { key: 'positive', label: '正面', color: '#2f9e63', hint: '值得被看见的好消息' },
  { key: 'neutral', label: '中性', color: '#9a9cab', hint: '建议与待办' },
  { key: 'negative', label: '负面', color: '#d94a5f', hint: '需要被认真对待' },
];

export function OrganizeBoard({
  notes,
  me,
  mode,
  palette,
  highlight,
  onLike,
  onEdit,
  onClose,
  onDrag,
  onMove,
}: OrganizeBoardProps) {
  return (
    <section className="organize-board" aria-label="按情绪智能整理">
      <header className="organize-board__head">
        <div>
          <h2>智能整理</h2>
          <p>按情绪把 {notes.length} 条建议归到一起，点击贴纸仍可点赞</p>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="退出智能整理">
          <CloseIcon size={18} />
        </button>
      </header>

      <div className="organize-grid">
        {COLUMNS.map((column) => {
          const items = notes.filter((note) => note.sentiment === column.key);
          return (
            <div className="organize-column" key={column.key}>
              <header className="organize-column__head">
                <span className="organize-column__dot" style={{ background: column.color }} />
                <strong>{column.label}</strong>
                <span className="organize-column__count">{items.length}</span>
                <span className="organize-column__pct">{percent(items.length, notes.length)}%</span>
                <small>{column.hint}</small>
              </header>

              <div className="organize-column__scroll">
                {items.length === 0 && <div className="organize-column__empty">暂无这一类的建议</div>}
                {items.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    me={me}
                    mode={mode}
                    palette={palette}
                    scale={1}
                    board
                    dim={highlight !== null && note.sentiment !== highlight}
                    onLike={onLike}
                    onEdit={onEdit}
                    onMove={onMove}
                    onDrag={onDrag}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
