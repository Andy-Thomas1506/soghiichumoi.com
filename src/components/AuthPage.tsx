import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Feather, Loader2, Moon, Sun, UserX } from 'lucide-react';

export type OAuthProvider = 'google' | 'github';
export type AuthMode = 'login' | 'sign-up';

export interface AuthUser {
  id: string;
  provider: OAuthProvider;
  name: string;
  email?: string;
  avatarUrl?: string;
}

interface AuthPageProps {
  mode: AuthMode;
  theme: 'light' | 'dark';
  canAccessHome: boolean;
  onToggleTheme: () => void;
  onNavigate: (path: '/' | '/login' | '/sign-up') => void;
  onAuthSuccess: (user: AuthUser | null) => void;
  onContinueWithoutAccount: () => void;
}

const PROVIDERS: Array<{
  id: OAuthProvider;
  name: string;
  loginLabel: string;
  signUpLabel: string;
}> = [
  {
    id: 'google',
    name: 'Google',
    loginLabel: 'Đăng nhập với Google',
    signUpLabel: 'Đăng ký với Google',
  },
  {
    id: 'github',
    name: 'GitHub',
    loginLabel: 'Đăng nhập với GitHub',
    signUpLabel: 'Đăng ký với GitHub',
  },
];

function ProviderLogo({ provider }: { provider: OAuthProvider }) {
  if (provider === 'google') {
    return (
      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.49 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.04v3.14C3.05 21.15 7.21 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.03 14.02A7.2 7.2 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.04A11.98 11.98 0 0 0 0 12c0 1.93.46 3.76 1.04 5.16l3.99-3.14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.85c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.85 1.04 6.84l3.99 3.14c.98-2.94 3.73-5.13 6.97-5.13Z"
        />
      </svg>
    );
  }

  return (
    <svg
      className="w-5 h-5 shrink-0 text-slate-900 dark:text-white"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.52.1.72-.23.72-.5 0-.25-.01-1.08-.02-1.96-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.53-1.17-1.53-.95-.65.07-.64.07-.64 1.06.08 1.61 1.08 1.61 1.08.94 1.61 2.46 1.14 3.06.87.09-.68.37-1.14.67-1.4-2.33-.26-4.78-1.17-4.78-5.18 0-1.15.41-2.08 1.08-2.82-.11-.27-.47-1.33.1-2.77 0 0 .88-.28 2.89 1.08a10.05 10.05 0 0 1 5.26 0c2.01-1.36 2.89-1.08 2.89-1.08.57 1.44.21 2.5.1 2.77.67.74 1.08 1.67 1.08 2.82 0 4.02-2.46 4.92-4.8 5.18.38.32.71.96.71 1.94 0 1.4-.01 2.53-.01 2.88 0 .28.19.61.73.5A10.5 10.5 0 0 0 22.5 12c0-5.8-4.7-10.5-10.5-10.5Z"
      />
    </svg>
  );
}

export const AuthPage: React.FC<AuthPageProps> = ({
  mode,
  theme,
  canAccessHome,
  onToggleTheme,
  onNavigate,
  onAuthSuccess,
  onContinueWithoutAccount,
}) => {
  const [connectingProvider, setConnectingProvider] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    setError(null);
  }, [mode]);

  useEffect(() => {
    const syncAndRedirect = async () => {
      try {
        const res = await fetch('/api/auth/status', { credentials: 'include' });
        if (res.ok) {
          const data = (await res.json()) as { connected: boolean; user: AuthUser | null };
          if (data.connected) {
            onAuthSuccess(data.user);
            return;
          }
        }
      } catch {
        // handled below
      }
      setError('Không thể xác minh phiên đăng nhập. Vui lòng thử lại hoặc tiếp tục với không có tài khoản.');
    };

    const handleAuthPayload = (payload: { type?: unknown; error?: unknown } | null | undefined) => {
      if (payload?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        try {
          popupRef.current?.close();
        } catch {
          // ignore
        }
        popupRef.current = null;
        setConnectingProvider(null);
        setError(null);
        void syncAndRedirect();
      } else if (payload?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        try {
          popupRef.current?.close();
        } catch {
          // ignore
        }
        popupRef.current = null;
        setConnectingProvider(null);
        setError(
          typeof payload.error === 'string' && payload.error
            ? payload.error
            : 'Đăng nhập không thành công. Vui lòng thử lại.'
        );
        // Consume any server-side flash error cookie left by callback
        void fetch('/api/auth/status', { credentials: 'include' }).catch(() => {});
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      handleAuthPayload(event.data);
    };

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('margin_oauth_channel');
        channel.onmessage = (event: MessageEvent) => {
          if (!popupRef.current) return;
          handleAuthPayload(event.data);
        };
      }
    } catch {
      channel = null;
    }

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      if (channel) channel.close();
      stopPolling();
    };
  }, [onAuthSuccess]);

  const handleOAuthStart = async (provider: OAuthProvider) => {
    setError(null);
    setConnectingProvider(provider);

    try {
      const response = await fetch(
        `/api/auth/url?provider=${encodeURIComponent(provider)}&mode=${encodeURIComponent(mode)}`,
        { credentials: 'include' }
      );
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        throw new Error(data.error || 'Không thể khởi tạo liên kết đăng nhập.');
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setConnectingProvider(null);
        setError('Trình duyệt đã chặn cửa sổ bật lên. Vui lòng cho phép pop-up để tiếp tục.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      let tickCount = 0;
      let checkingStatus = false;
      pollTimerRef.current = window.setInterval(async () => {
        tickCount += 1;
        const isClosed = popup.closed;
        const shouldCheckWhileOpen = !isClosed && tickCount % 5 === 0;
        if ((!isClosed && !shouldCheckWhileOpen) || checkingStatus) return;

        checkingStatus = true;
        if (isClosed) {
          stopPolling();
          popupRef.current = null;
          setConnectingProvider(null);
        }

        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const status = (await statusRes.json()) as {
              connected: boolean;
              user: AuthUser | null;
              authError?: string | null;
            };
            if (status.connected) {
              stopPolling();
              try {
                popup.close();
              } catch {
                // ignore
              }
              popupRef.current = null;
              setConnectingProvider(null);
              onAuthSuccess(status.user);
            } else if (status.authError) {
              stopPolling();
              try {
                popup.close();
              } catch {
                // ignore
              }
              popupRef.current = null;
              setConnectingProvider(null);
              setError(status.authError);
            }
          }
        } catch {
          // ignore transient status errors while polling
        } finally {
          checkingStatus = false;
        }
      }, 300);
    } catch (err) {
      setConnectingProvider(null);
      setError(
        err instanceof Error ? err.message : 'Đã xảy ra lỗi khi kết nối nhà cung cấp.'
      );
    }
  };

  const isSignUp = mode === 'sign-up';

  return (
    <div className="min-h-dvh flex flex-col bg-[#F4F4F6] text-slate-900 dark:bg-[#111216] dark:text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#16181E] shrink-0">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate(canAccessHome ? '/' : '/login')}
            className="inline-flex items-center gap-2.5 text-[16px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-[#7C5CE6] text-white inline-flex items-center justify-center shrink-0">
              <Feather className="w-4 h-4" />
            </span>
            <span>margin</span>
          </button>

          <nav className="hidden sm:flex items-center gap-6 text-[13.5px] font-medium text-slate-600 dark:text-slate-300">
            {canAccessHome && (
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Trang chủ
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !isSignUp
                  ? 'text-[#5B3FD4] dark:text-[#C8B9FA] font-semibold'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/sign-up')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSignUp
                  ? 'text-[#5B3FD4] dark:text-[#C8B9FA] font-semibold'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Đăng ký
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              title={theme === 'light' ? 'Chuyển sang chế độ tối' : 'Chuyển sang chế độ sáng'}
              aria-label={theme === 'light' ? 'Chuyển sang chế độ tối' : 'Chuyển sang chế độ sáng'}
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace Layout */}
      <main className="flex-1 flex items-center justify-center px-5 sm:px-8 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Editorial Summary */}
          <section className="lg:col-span-6 space-y-5 text-left">
            <h1 className="text-[30px] sm:text-[38px] font-bold tracking-tight leading-tight text-slate-900 dark:text-white text-balance">
              {isSignUp
                ? 'Khởi tạo không gian ghi chú cá nhân của bạn'
                : 'Chào mừng trở lại sổ ghi chú của bạn'}
            </h1>
            <p className="text-[15.5px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-lg">
              {isSignUp
                ? 'Đăng ký nhanh bằng tài khoản Google hoặc GitHub, hoặc tiếp tục không cần tài khoản để sử dụng ngay không gian ghi chú cá nhân.'
                : 'Đăng nhập bằng tài khoản Google hoặc GitHub, hoặc chọn tiếp tục với không có tài khoản để mở trang chủ ghi chú của bạn.'}
            </p>

            <div className="pt-2 space-y-2.5 text-[13.5px] text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span>Soạn thảo văn bản trực quan</span>
                <span aria-hidden="true">·</span>
                <span>Phân loại theo nhãn màu</span>
              </div>
              <div className="flex items-center gap-2">
                <span>Chế độ xem chỉ đọc</span>
                <span aria-hidden="true">·</span>
                <span>Xuất Markdown tiện lợi</span>
              </div>
            </div>

            {canAccessHome && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="inline-flex items-center gap-2 text-[13.5px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại trang chủ</span>
                </button>
              </div>
            )}
          </section>

          {/* Right Auth Card */}
          <section className="lg:col-span-6">
            <div className="rounded-xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-[#171920] space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                  {isSignUp ? 'Đăng ký tài khoản' : 'Đăng nhập'}
                </h2>
                <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
                  {isSignUp
                    ? 'Chọn một nhà cung cấp bên dưới để tạo tài khoản mới.'
                    : 'Chọn một nhà cung cấp bên dưới để tiếp tục.'}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  {error}
                </div>
              )}

              <div className="space-y-3">
                {PROVIDERS.map((provider) => {
                  const isBusy = connectingProvider === provider.id;
                  const disabled = connectingProvider !== null;
                  return (
                    <button
                      key={provider.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleOAuthStart(provider.id)}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-[14px] font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#1E2028] dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:border-slate-600 transition-colors flex items-center justify-center gap-3 whitespace-nowrap disabled:opacity-60 disabled:cursor-default cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6]"
                    >
                      {isBusy ? (
                        <Loader2 className="w-5 h-5 animate-spin text-[#7C5CE6] shrink-0" />
                      ) : (
                        <ProviderLogo provider={provider.id} />
                      )}
                      <span>
                        {isBusy
                          ? `Đang kết nối ${provider.name}...`
                          : isSignUp
                            ? provider.signUpLabel
                            : provider.loginLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative flex items-center py-0.5">
                <div className="flex-1 border-t border-slate-200/80 dark:border-slate-800" />
                <span className="px-3 text-[12px] text-slate-400 dark:text-slate-500">hoặc</span>
                <div className="flex-1 border-t border-slate-200/80 dark:border-slate-800" />
              </div>

              <button
                type="button"
                disabled={connectingProvider !== null}
                onClick={onContinueWithoutAccount}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-200/90 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 text-[13.5px] font-medium text-slate-700 dark:border-slate-800 dark:bg-[#1A1C23] dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:border-slate-700 transition-colors flex items-center justify-center gap-2.5 whitespace-nowrap disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6]"
              >
                <UserX className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>Tiếp tục với không có tài khoản</span>
              </button>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-500 dark:text-slate-400">
                <span>
                  {isSignUp ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate(isSignUp ? '/login' : '/sign-up')}
                  className="font-semibold text-[#5B3FD4] hover:text-[#4B2FC4] dark:text-[#C8B9FA] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isSignUp ? 'Đăng nhập ngay' : 'Đăng ký ngay'}
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
