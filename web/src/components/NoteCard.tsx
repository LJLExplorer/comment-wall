import { useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { AuthedUser, Note, PaletteMode, ToolMode } from '../types';
import { CLASSIC_COLORS, EMOTION_COLORS } from '../types';
import { NOTE_WIDTH, WORLD } from '../lib/constants';
import { formatNoteTime } from '../lib/format';
import { HeartIcon, PenIcon } from './Icons';

interface NoteCardProps {
  note: Note;
  me: AuthedUser | null;
  mode: ToolMode;
  palette: PaletteMode;
  scale: number;
  board?: boolean;
  dim?: boolean;
  onLike: (note: Note) => void;
  onEdit: (note: Note) => void;
  onMove: (note: Note, x: number, y: number, rotation: number) => void;
  onDrag: (id: string, x: number, y: number) => void;
}

interface DragState {
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  lastX: number;
  lastY: number;
  lastEmit: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function NoteCard({
  note,
  me,
  mode,
  palette,
  scale,
  board = false,
  dim = false,
  onLike,
  onEdit,
  onMove,
  onDrag,
}: NoteCardProps) {
  const colors = palette === 'emotion' ? EMOTION_COLORS[note.sentiment] : CLASSIC_COLORS[note.colorKey];
  const isMine = me?.id === note.author.id;
  const canDrag = !board && mode === 'drag' && isMine;
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    setDragPos(null);
  }, [note.x, note.y]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (!canDrag || event.button !== 0) return;
    if ((event.target as HTMLElement).closest('button')) return;
    event.stopPropagation();
    event.preventDefault();

    const drag: DragState = {
      startX: event.clientX,
      startY: event.clientY,
      originX: note.x,
      originY: note.y,
      lastX: note.x,
      lastY: note.y,
      lastEmit: 0,
    };
    dragRef.current = drag;
    setDragging(true);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const dx = (moveEvent.clientX - current.startX) / (scale || 1);
      const dy = (moveEvent.clientY - current.startY) / (scale || 1);
      const x = Math.round(clamp(current.originX + dx, 24, WORLD.width - NOTE_WIDTH - 24));
      const y = Math.round(clamp(current.originY + dy, 24, WORLD.height - 280));
      current.lastX = x;
      current.lastY = y;
      setDragPos({ x, y });
      const now = Date.now();
      if (now - current.lastEmit > 50) {
        current.lastEmit = now;
        onDrag(note.id, x, y);
      }
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      const current = dragRef.current;
      dragRef.current = null;
      setDragging(false);
      if (current) onMove(note, current.lastX, current.lastY, note.rotation);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  const handleClick = (event: ReactMouseEvent) => {
    event.stopPropagation();
    if (mode === 'like' && !board) {
      onLike(note);
    }
  };

  const handleDoubleClick = (event: ReactMouseEvent) => {
    event.stopPropagation();
    if (isMine) onEdit(note);
  };

  const handleLike = (event: ReactMouseEvent) => {
    event.stopPropagation();
    onLike(note);
  };

  const handleEdit = (event: ReactMouseEvent) => {
    event.stopPropagation();
    onEdit(note);
  };

  const display = dragPos ?? { x: note.x, y: note.y };
  const style = {
    '--note-bg': colors.bg,
    '--note-tape': colors.tape,
    '--note-ink': colors.ink,
    ...(board
      ? {}
      : {
          left: display.x,
          top: display.y,
          transform: `rotate(${note.rotation}deg)`,
          zIndex: dragging ? 60 : Math.round(note.y) + 1,
        }),
  } as CSSProperties;

  const className = [
    'note',
    board ? 'note--board' : '',
    isMine ? 'note--mine' : '',
    dragging ? 'note--dragging' : '',
    dim ? 'note--dim' : '',
    canDrag ? 'note--draggable' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      className={className}
      style={style}
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      aria-label={`${note.author.name} 的建议`}
    >
      <span className="note__tape" aria-hidden="true" />

      {isMine && (
        <button type="button" className="note__edit" onClick={handleEdit} title="编辑我的建议" aria-label="编辑我的建议">
          <PenIcon size={14} />
        </button>
      )}

      <div className="note__content" dangerouslySetInnerHTML={{ __html: note.contentHtml }} />

      <footer className="note__meta">
        <img className="note__avatar" src={note.author.avatar} alt="" loading="lazy" />
        <div className="note__who">
          <span className="note__name">{note.author.name}</span>
          <time className="note__time" dateTime={new Date(note.createdAt).toISOString()}>
            {formatNoteTime(note.createdAt)}
          </time>
        </div>
        <button
          type="button"
          className={`note__like ${note.likedByMe ? 'is-liked' : ''}`}
          onClick={handleLike}
          title={isMine ? '不能给自己的建议点赞' : note.likedByMe ? '取消点赞' : '点赞'}
          aria-label={note.likedByMe ? '取消点赞' : '点赞'}
          aria-pressed={note.likedByMe}
        >
          <HeartIcon size={15} filled={note.likedByMe} />
          <span>{note.likeCount}</span>
        </button>
      </footer>
    </article>
  );
}
