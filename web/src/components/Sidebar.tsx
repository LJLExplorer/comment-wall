import type { AuthedUser, PublicUser } from '../types';
import { UserIcon } from './Icons';

interface SidebarProps {
  online: PublicUser[];
  me: AuthedUser | null;
  onLogin: () => void;
  onLogout: () => void;
}

export function Sidebar({ online, me, onLogin, onLogout }: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="在线用户">
      <div className="sidebar__brand" title="实时评论墙">
        <img src="/logo.svg" alt="鹰眼智能" width={30} height={30} />
      </div>

      <div className="sidebar__divider" />

      <div className="sidebar__people">
        {online.map((user) => (
          <div className="avatar-badge" key={user.id} title={`${user.name} · 在线`}>
            <img src={user.avatar} alt={user.name} className="avatar-badge__img" />
            <span className="avatar-badge__dot" aria-hidden="true" />
          </div>
        ))}
      </div>

      <div className="sidebar__spacer" />

      {me ? (
        <div className="sidebar__me">
          <button type="button" className="avatar-badge avatar-badge--me" title={`${me.name}（我）· 退出登录`} onClick={onLogout}>
            <img src={me.avatar} alt={me.name} className="avatar-badge__img" />
            <span className="avatar-badge__dot" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="sidebar__me">
          <button type="button" className="avatar-badge avatar-badge--guest" title="登录" onClick={onLogin}>
            <UserIcon size={20} />
          </button>
        </div>
      )}
    </aside>
  );
}
