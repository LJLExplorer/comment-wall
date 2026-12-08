import { useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from './lib/api';
import { emitAck, socket } from './lib/socket';
import { formatStamp } from './lib/format';
import type { AuthedUser, Note, PaletteMode, PendingIntent, PublicUser, Sentiment, ToastItem, ToastKind, ToolMode } from './types';
import { Sidebar } from './components/Sidebar';
import { Canvas } from './components/Canvas';
import { Toolbar } from './components/Toolbar';
import { EmotionPanel } from './components/EmotionPanel';
import { OrganizeBoard } from './components/OrganizeBoard';
import { ComposeModal } from './components/ComposeModal';
import { AuthModal } from './components/AuthModal';
import { ToastStack } from './components/ToastStack';
import { ChevronDownIcon, CloudIcon, LogoutIcon, UserIcon } from './components/Icons';

type ComposeState =
  | { mode: 'create'; x: number; y: number }
  | { mode: 'edit'; note: Note };

const PENDING_TTL = 5 * 60 * 1000;

export default function App() {
  const [me, setMe] = useState<AuthedUser | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [online, setOnline] = useState<PublicUser[]>([]);
  const [connected, setConnected] = useState(false);
  const [lastSync, setLastSync] = useState(Date.now());

  const [mode, setMode] = useState<ToolMode>('add');
  const [palette, setPalette] = useState<PaletteMode>('emotion');
  const [organized, setOrganized] = useState(false);
  const [highlight, setHighlight] = useState<Sentiment | null>(null);

  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);
  const [compose, setCompose] = useState<ComposeState | null>(null);
  const [pending, setPending] = useState<PendingIntent | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [userMenu, setUserMenu] = useState(false);

  const meRef = useRef<AuthedUser | null>(null);
  const notesRef = useRef<Note[]>([]);
  const toastId = useRef(0);

  useEffect(() => {
    meRef.current = me;
  }, [me]);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  const pushToast = (message: string, kind: ToastKind = 'info') => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  };

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [meRes, stateRes] = await Promise.all([api.me(), api.state()]);
        if (cancelled) return;
        setMe(meRes.user);
        meRef.current = meRes.user;
        setNotes(stateRes.notes);
        setLastSync(Date.now());
      } catch (error) {
        pushToast(error instanceof ApiError ? error.message : '加载失败，请刷新重试', 'error');
      } finally {
        if (!cancelled) socket.connect();
      }
    })();

    return () => {
      cancelled = true;
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      setLastSync(Date.now());
      api
        .state()
        .then((state) => {
          setNotes(state.notes);
          setMe(state.me);
          meRef.current = state.me;
        })
        .catch(() => undefined);
    };
    const onDisconnect = () => setConnected(false);

    const onCreated = (note: Note) => {
      setNotes((prev) => (prev.some((item) => item.id === note.id) ? prev : [...prev, note]));
      setLastSync(Date.now());
    };
    const onUpdated = (note: Note) => {
      setNotes((prev) =>
        prev.map((item) =>
          item.id === note.id
            ? { ...note, likedByMe: item.likedByMe, likeCount: note.likeCount }
            : item,
        ),
      );
      setLastSync(Date.now());
    };
    const onDragging = (payload: { id: string; x: number; y: number }) => {
      setNotes((prev) => prev.map((item) => (item.id === payload.id ? { ...item, x: payload.x, y: payload.y } : item)));
    };
    const onMoved = (payload: { id: string; x: number; y: number; rotation: number; updatedAt: number }) => {
      setNotes((prev) =>
        prev.map((item) =>
          item.id === payload.id
            ? { ...item, x: payload.x, y: payload.y, rotation: payload.rotation, updatedAt: payload.updatedAt }
            : item,
        ),
      );
      setLastSync(Date.now());
    };
    const onLiked = (payload: { id: string; count: number; liked: boolean; userId: string }) => {
      setNotes((prev) =>
        prev.map((item) =>
          item.id === payload.id
            ? {
                ...item,
                likeCount: payload.count,
                likedByMe: payload.userId === meRef.current?.id ? payload.liked : item.likedByMe,
              }
            : item,
        ),
      );
      setLastSync(Date.now());
    };
    const onPresence = (payload: { users: PublicUser[] }) => setOnline(payload.users);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('note:created', onCreated);
    socket.on('note:updated', onUpdated);
    socket.on('note:dragging', onDragging);
    socket.on('note:moved', onMoved);
    socket.on('note:liked', onLiked);
    socket.on('presence:list', onPresence);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('note:created', onCreated);
      socket.off('note:updated', onUpdated);
      socket.off('note:dragging', onDragging);
      socket.off('note:moved', onMoved);
      socket.off('note:liked', onLiked);
      socket.off('presence:list', onPresence);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requireAuth = (intent: PendingIntent): boolean => {
    if (meRef.current) return true;
    setPending(intent);
    setAuthModal('login');
    pushToast('请先登录后再操作', 'info');
    return false;
  };

  const doLike = (note: Note) => {
    const current = notesRef.current.find((item) => item.id === note.id) ?? note;
    const currentMe = meRef.current;
    if (!currentMe) {
      requireAuth({ type: 'like', noteId: current.id, at: Date.now() });
      return;
    }
    if (current.author.id === currentMe.id) {
      pushToast('不能给自己的建议点赞', 'error');
      return;
    }

    const nextLiked = !current.likedByMe;
    setNotes((prev) =>
      prev.map((item) =>
        item.id === current.id
          ? { ...item, likedByMe: nextLiked, likeCount: Math.max(0, item.likeCount + (nextLiked ? 1 : -1)) }
          : item,
      ),
    );
    setLastSync(Date.now());

    emitAck('note:like', { id: current.id, liked: nextLiked }).catch((error: Error) => {
      setNotes((prev) =>
        prev.map((item) =>
          item.id === current.id ? { ...item, likedByMe: current.likedByMe, likeCount: current.likeCount } : item,
        ),
      );
      pushToast(error.message, 'error');
    });
  };

  const handleCanvasClick = (x: number, y: number) => {
    if (!requireAuth({ type: 'create', x, y, at: Date.now() })) return;
    setCompose({ mode: 'create', x, y });
  };

  const handleEdit = (note: Note) => {
    if (!meRef.current) {
      requireAuth({ type: 'like', noteId: note.id, at: Date.now() });
      return;
    }
    setCompose({ mode: 'edit', note });
  };

  const handleMove = (note: Note, x: number, y: number, rotation: number) => {
    if (!meRef.current) return;
    setNotes((prev) => prev.map((item) => (item.id === note.id ? { ...item, x, y, rotation } : item)));
    emitAck('note:move', { id: note.id, x, y, rotation })
      .then(() => setLastSync(Date.now()))
      .catch((error: Error) => {
        pushToast(error.message, 'error');
        api
          .state()
          .then((state) => setNotes(state.notes))
          .catch(() => undefined);
      });
  };

  const handleDrag = (id: string, x: number, y: number) => {
    socket.emit('note:drag', { id, x, y });
  };

  const handleModeChange = (next: ToolMode) => {
    if (organized) {
      setOrganized(false);
      if (next === 'add') pushToast('已回到画布，点击任意位置发表建议', 'info');
    }
    setMode(next);
  };

  const handleToggleOrganize = () => {
    setOrganized((value) => {
      const next = !value;
      if (next) setMode('like');
      return next;
    });
  };

  const submitCompose = async (html: string) => {
    if (!compose) return;
    if (compose.mode === 'create') {
      const result = await emitAck<{ note: Note }>('note:create', {
        contentHtml: html,
        x: compose.x,
        y: compose.y,
      });
      setNotes((prev) => (prev.some((item) => item.id === result.note.id) ? prev : [...prev, result.note]));
      pushToast('发表成功，已同步给所有人', 'success');
    } else {
      const result = await emitAck<{ note: Note }>('note:update', {
        id: compose.note.id,
        contentHtml: html,
      });
      setNotes((prev) => prev.map((item) => (item.id === result.note.id ? result.note : item)));
      pushToast('修改已同步', 'success');
    }
    setLastSync(Date.now());
    setCompose(null);
  };

  const handleAuthed = (user: AuthedUser) => {
    setMe(user);
    meRef.current = user;
    setAuthModal(null);
    setUserMenu(false);
    pushToast(`欢迎，${user.name}`, 'success');

    const intent = pending;
    setPending(null);
    if (intent && Date.now() - intent.at <= PENDING_TTL) {
      if (intent.type === 'create' && typeof intent.x === 'number' && typeof intent.y === 'number') {
        setCompose({ mode: 'create', x: intent.x, y: intent.y });
      } else if (intent.type === 'like' && intent.noteId) {
        const target = notesRef.current.find((item) => item.id === intent.noteId);
        if (target) {
          socket.disconnect();
          socket.once('connect', () => doLike(target));
          socket.connect();
          return;
        }
      }
    }

    socket.disconnect();
    socket.connect();
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      /* ignore */
    }
    setMe(null);
    meRef.current = null;
    setUserMenu(false);
    setOnline([]);
    socket.disconnect();
    socket.connect();
    pushToast('已退出登录', 'info');
  };

  const counts = useMemo(() => {
    const base: Record<Sentiment, number> = { positive: 0, negative: 0, neutral: 0 };
    for (const note of notes) base[note.sentiment] += 1;
    return base;
  }, [notes]);

  const visibleOnline = online.filter((user) => user.id !== me?.id);

  return (
    <div className="app">
      <Sidebar online={visibleOnline} me={me} onLogin={() => setAuthModal('login')} onLogout={handleLogout} />

      <main className="stage">
        {!organized && (
          <Canvas
            notes={notes}
            me={me}
            mode={mode}
            palette={palette}
            highlight={highlight}
            onCanvasClick={handleCanvasClick}
            onLike={doLike}
            onEdit={handleEdit}
            onMove={handleMove}
            onDrag={handleDrag}
          />
        )}

        {organized && (
          <OrganizeBoard
            notes={notes}
            me={me}
            mode={mode}
            palette={palette}
            highlight={highlight}
            onLike={doLike}
            onEdit={handleEdit}
            onClose={() => setOrganized(false)}
            onDrag={handleDrag}
            onMove={handleMove}
          />
        )}

        <header className="topbar">
          <div className="topbar__count">
            共反馈 <strong>{notes.length}</strong> 条建议
          </div>

          <div className="topbar__right">
            <span className={`sync-status ${connected ? '' : 'is-offline'}`}>
              <CloudIcon size={15} />
              {formatStamp(lastSync)} {connected ? '已同步' : '连接中…'}
            </span>

            {me ? (
              <div className="user-menu">
                <button type="button" className="user-chip" onClick={() => setUserMenu((value) => !value)}>
                  <img src={me.avatar} alt="" />
                  <span>{me.name}</span>
                  <ChevronDownIcon size={15} />
                </button>
                {userMenu && (
                  <div className="user-menu__panel">
                    <div className="user-menu__who">
                      <strong>{me.name}</strong>
                      <span>{me.email}</span>
                    </div>
                    <button type="button" onClick={handleLogout}>
                      <LogoutIcon size={16} />
                      退出登录
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="auth-actions">
                <button type="button" className="auth-button auth-button--ghost" onClick={() => setAuthModal('register')}>
                  注册
                </button>
                <button type="button" className="auth-button auth-button--dark" onClick={() => setAuthModal('login')}>
                  <UserIcon size={17} />
                  登录
                </button>
              </div>
            )}
          </div>
        </header>

        <Toolbar
          mode={mode}
          organized={organized}
          onModeChange={handleModeChange}
          onToggleOrganize={handleToggleOrganize}
        />

        {!organized && (
          <EmotionPanel
            counts={counts}
            total={notes.length}
            palette={palette}
            onPaletteChange={setPalette}
            highlight={highlight}
            onHighlight={setHighlight}
            organized={organized}
            onToggleOrganize={handleToggleOrganize}
          />
        )}
      </main>

      {authModal && (
        <AuthModal
          mode={authModal}
          onClose={() => setAuthModal(null)}
          onSwitch={setAuthModal}
          onSuccess={handleAuthed}
        />
      )}

      {compose && (
        <ComposeModal
          mode={compose.mode}
          initialHtml={compose.mode === 'edit' ? compose.note.contentHtml : undefined}
          onClose={() => setCompose(null)}
          onSubmit={submitCompose}
        />
      )}

      <ToastStack toasts={toasts} />
    </div>
  );
}
