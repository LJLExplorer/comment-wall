import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../lib/api';
import type { AuthedUser } from '../types';
import { CloseIcon, EyeIcon, EyeOffIcon, LockIcon, UserIcon } from './Icons';

interface AuthModalProps {
  mode: 'login' | 'register';
  onClose: () => void;
  onSwitch: (mode: 'login' | 'register') => void;
  onSuccess: (user: AuthedUser) => void;
}

const REMEMBER_KEY = 'cw_email';

export function AuthModal({ mode, onClose, onSwitch, onSuccess }: AuthModalProps) {
  const remembered = typeof localStorage !== 'undefined' ? localStorage.getItem(REMEMBER_KEY) ?? '' : '';
  const [email, setEmail] = useState(remembered);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [autoLogin, setAutoLogin] = useState(Boolean(remembered));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isLogin = mode === 'login';
  const canSubmit = email.trim().length > 0 && password.length >= 6 && !loading;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      const result = isLogin ? await api.login(email.trim(), password) : await api.register(email.trim(), password);
      if (autoLogin) localStorage.setItem(REMEMBER_KEY, email.trim());
      else localStorage.removeItem(REMEMBER_KEY);
      onSuccess(result.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '网络异常，请稍后再试');
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="icon-button auth-modal__close" onClick={onClose} aria-label="关闭">
          <CloseIcon size={17} />
        </button>

        <div className="auth-modal__brand">
          <img src="/logo.svg" alt="" width={26} height={26} />
          <span>Talon</span>
        </div>

        <h2 id="auth-title">{isLogin ? '账号登录解锁更多功能' : '注册为Talon用户'}</h2>
        <p className="auth-modal__sub">
          {isLogin ? '登录后即可发表建议、点赞和拖动自己的贴纸' : '注册后自动登录，开始参与这面实时评论墙'}
        </p>

        <form onSubmit={submit} noValidate>
          <label className={`field ${error ? 'field--error' : ''}`}>
            <UserIcon size={17} />
            <input
              type="email"
              autoComplete="email"
              placeholder="输入用户账号"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError(null);
              }}
              autoFocus
            />
          </label>

          <label className={`field ${error ? 'field--error' : ''}`}>
            <LockIcon size={17} />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              placeholder="输入6-30位密码"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError(null);
              }}
              minLength={6}
              maxLength={30}
            />
            <button
              type="button"
              className="field__eye"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? '隐藏密码' : '显示密码'}
            >
              {showPassword ? <EyeIcon size={17} /> : <EyeOffIcon size={17} />}
            </button>
          </label>

          {error && (
            <div className="auth-modal__error" role="alert">
              <span>!</span>
              {error}
            </div>
          )}

          {isLogin && (
            <label className="checkbox">
              <input type="checkbox" checked={autoLogin} onChange={(event) => setAutoLogin(event.target.checked)} />
              <span className="checkbox__box" aria-hidden="true" />
              自动登录
            </label>
          )}

          <button type="submit" className="auth-modal__submit" disabled={!canSubmit}>
            {loading ? '请稍候…' : isLogin ? '登录' : '注册/登录'}
          </button>
        </form>

        <p className="auth-modal__terms">
          {isLogin ? '登录' : '注册'}视为您已阅读并同意 <a href="#terms">用户协议</a>、
          <a href="#privacy">隐私政策</a>
        </p>

        <div className="auth-modal__switch">
          {isLogin ? '还没有账号？' : '已经有账号？'}
          <button type="button" onClick={() => onSwitch(isLogin ? 'register' : 'login')}>
            {isLogin ? '立即注册' : '去登录'}
          </button>
        </div>

        <div className="auth-modal__demo">
          演示账号 <code>coolchenfgeng@gmail.com</code> / <code>123456</code>
        </div>
      </div>
    </div>
  );
}
