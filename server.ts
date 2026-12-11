import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  AUTH_ERROR_COOKIE_NAME,
  AuthMode,
  OAuthProvider,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  buildProviderAuthorizeUrl,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  exchangeCodeAndFetchUser,
  getProviderCredentials,
  getRedirectUri,
  getSession,
  isAccountRegistered,
  isAllowedRequestOrigin,
  registerAccount,
  renderOAuthCallbackHtml,
  saveSession,
} from './server/oauthHelpers.ts';

const VALID_PROVIDERS = new Set<string>(['google', 'github']);

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const PROVIDER_ENV_HINT: Record<OAuthProvider, string> = {
  google: 'GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET',
  github: 'GITHUB_CLIENT_ID và GITHUB_CLIENT_SECRET',
};

app.get('/api/auth/providers', (_req, res) => {
  const g = getProviderCredentials('google');
  const gh = getProviderCredentials('github');
  res.json({
    google: Boolean(g.clientId && g.clientSecret),
    github: Boolean(gh.clientId && gh.clientSecret),
  });
});

app.get('/api/auth/url', (req, res) => {
  const rawProvider = typeof req.query['provider'] === 'string' ? req.query['provider'] : '';
  if (!VALID_PROVIDERS.has(rawProvider)) {
    res.status(400).json({ error: 'Nhà cung cấp đăng nhập không hợp lệ.' });
    return;
  }
  const provider = rawProvider as OAuthProvider;
  const mode: AuthMode = req.query['mode'] === 'sign-up' ? 'sign-up' : 'login';

  const { clientId, clientSecret } = getProviderCredentials(provider);
  if (!clientId || !clientSecret) {
    res.status(400).json({
      error: `Chưa cấu hình ${PROVIDER_ENV_HINT[provider]} trong Settings > Secrets.`,
    });
    return;
  }

  const { state, nonce, codeChallenge } = createOAuthState(provider, mode);
  res.clearCookie(AUTH_ERROR_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const redirectUri = getRedirectUri('/auth/callback');
  const url = buildProviderAuthorizeUrl(
    provider,
    clientId,
    redirectUri,
    state,
    codeChallenge,
    mode
  );
  res.json({ url });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const errorDesc =
    typeof req.query['error_description'] === 'string'
      ? req.query['error_description']
      : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  const consumed = consumeOAuthState(state, stateNonce);
  if (error || !code || !consumed) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Phiên xác thực không hợp lệ hoặc đã hết hạn.'));
    return;
  }

  try {
    const redirectUri = getRedirectUri('/auth/callback');
    const { user, accessToken } = await exchangeCodeAndFetchUser(
      consumed.provider,
      code,
      consumed.codeVerifier,
      redirectUri
    );

    if (consumed.mode === 'sign-up' && isAccountRegistered(user.id)) {
      const duplicateMessage =
        'Tài khoản này đã được đăng ký trước đó. Vui lòng chuyển sang trang Đăng nhập.';
      res.cookie(AUTH_ERROR_COOKIE_NAME, duplicateMessage, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 60 * 1000,
      });
      res
        .status(409)
        .type('html')
        .send(renderOAuthCallbackHtml(false, duplicateMessage));
      return;
    }

    registerAccount(user.id);
    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSession(sessionId, user, accessToken);
    res.clearCookie(AUTH_ERROR_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('OAuth callback error:', err);
    const message =
      err instanceof Error ? err.message : 'Không thể hoàn tất xác thực OAuth.';
    res.cookie(AUTH_ERROR_COOKIE_NAME, message, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 60 * 1000,
    });
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, message));
  }
});

app.get('/api/auth/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  const rawAuthError = req.cookies?.[AUTH_ERROR_COOKIE_NAME];
  const authError = typeof rawAuthError === 'string' && rawAuthError ? rawAuthError : null;
  if (authError) {
    res.clearCookie(AUTH_ERROR_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  }
  res.json({
    connected: Boolean(session),
    user: session?.user ?? null,
    authError,
  });
});

app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);

  if (process.env['NODE_ENV'] !== 'production') {
    const srcAssetsPath = path.resolve('src/assets');
    if (fs.existsSync(srcAssetsPath)) {
      app.use('/src/assets', express.static(srcAssetsPath));
    }

    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    // Ensure root "/", "/login", "/sign-up" resolve cleanly even when vite.config.ts sets a subpath base
    app.use(async (req, res, next) => {
      if (
        req.method !== 'GET' ||
        req.path.startsWith('/api/') ||
        req.path.startsWith('/auth/callback') ||
        req.path.startsWith('/soghiichu2.com/') ||
        req.path.startsWith('/@') ||
        req.path.startsWith('/src/') ||
        req.path.startsWith('/node_modules/')
      ) {
        next();
        return;
      }

      const accept = req.headers.accept || '';
      const cleanPath = req.path.replace(/\/+$/, '') || '/';
      const isPageRoute =
        cleanPath === '/' ||
        cleanPath === '/all-notes' ||
        cleanPath === '/favorites' ||
        cleanPath === '/archive' ||
        cleanPath === '/deleted-notes' ||
        cleanPath === '/login' ||
        cleanPath === '/sign-up' ||
        accept.includes('text/html');

      if (!isPageRoute) {
        next();
        return;
      }

      try {
        const rawHtml = fs.readFileSync(path.resolve('index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml('/soghiichu2.com/', rawHtml);
        res
          .status(200)
          .set({ 'Content-Type': 'text/html', 'Cache-Control': 'no-store' })
          .end(transformed);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use('/soghiichu2.com', express.static(distPath));
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
