import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { AuthedUser, Note, PaletteMode, Sentiment, ToolMode } from '../types';
import { WORLD } from '../lib/constants';
import { NoteCard } from './NoteCard';
import { PenIcon } from './Icons';

interface CanvasProps {
  notes: Note[];
  me: AuthedUser | null;
  mode: ToolMode;
  palette: PaletteMode;
  highlight: Sentiment | null;
  onCanvasClick: (x: number, y: number) => void;
  onLike: (note: Note) => void;
  onEdit: (note: Note) => void;
  onMove: (note: Note, x: number, y: number, rotation: number) => void;
  onDrag: (id: string, x: number, y: number) => void;
}

export function Canvas({
  notes,
  me,
  mode,
  palette,
  highlight,
  onCanvasClick,
  onLike,
  onEdit,
  onMove,
  onDrag,
}: CanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const downRef = useRef<{ x: number; y: number } | null>(null);
  const [scale, setScale] = useState(0.7);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const compute = () => {
      const next = Math.min(element.clientWidth / WORLD.width, element.clientHeight / WORLD.height);
      setScale(Number.isFinite(next) && next > 0 ? next : 0.7);
    };
    compute();
    const observer = new ResizeObserver(compute);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest('.note')) return;
    downRef.current = { x: event.clientX, y: event.clientY };
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const down = downRef.current;
    downRef.current = null;
    if (!down) return;
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) return;
    if ((event.target as HTMLElement).closest('.note')) return;
    const world = worldRef.current;
    if (!world) return;
    const rect = world.getBoundingClientRect();
    const x = (event.clientX - rect.left) / (rect.width / WORLD.width);
    const y = (event.clientY - rect.top) / (rect.height / WORLD.height);
    if (x < 0 || y < 0 || x > WORLD.width || y > WORLD.height) return;
    onCanvasClick(x, y);
  };

  return (
    <div className={`canvas-viewport canvas-viewport--${mode}`} ref={viewportRef}>
      <div
        className="world-shell"
        style={{ width: WORLD.width * scale, height: WORLD.height * scale }}
      >
        <div
          className="world"
          ref={worldRef}
          style={{ width: WORLD.width, height: WORLD.height, transform: `scale(${scale})` }}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          {notes.length === 0 && (
            <div className="canvas-empty" aria-live="polite">
              <PenIcon size={26} />
              <strong>这面墙还是空的</strong>
              <span>点击画布任意位置，留下第一条建议</span>
            </div>
          )}

          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              me={me}
              mode={mode}
              palette={palette}
              scale={scale}
              dim={highlight !== null && note.sentiment !== highlight}
              onLike={onLike}
              onEdit={onEdit}
              onMove={onMove}
              onDrag={onDrag}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
