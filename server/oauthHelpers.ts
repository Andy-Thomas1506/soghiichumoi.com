import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type OAuthProvider = 'google' | 'github';
export type AuthMode = 'login' | 'sign-up';

export interface AuthUser {
  id: string;
  provider: OAuthProvider;
  name: string;
  email?: string;
  avatarUrl?: string;
}

interface PendingStateEntry {
  nonceHash: string;
  provider: OAuthProvider;
  mode: AuthMode;
  codeVerifier: string;
  expiresAt: number;
}

interface SessionEntry {
  user: AuthUser;
  accessToken: string;
  expiresAt: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

interface PersistedSessionEntry {
  user: AuthUser;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __oauthPendingStates?: Map<string, PendingStateEntry>;
  __oauthSessions?: Map<string, SessionEntry>;
  __oauthPersistedSessions?: Map<string, PersistedSessionEntry>;
  __oauthRegisteredUsers?: Set<string>;
};

const pendingStates = (globalStore.__oauthPendingStates ??= new Map());
const sessions = (globalStore.__oauthSessions ??= new Map());

const DATA_DIR = path.resolve('.data');
const REGISTERED_USERS_FILE = path.resolve(DATA_DIR, 'registered-users.json');
const SESSIONS_FILE = path.resolve(DATA_DIR, 'sessions.json');

function loadRegisteredUsersSet(): Set<string> {
  if (globalStore.__oauthRegisteredUsers) {
    return globalStore.__oauthRegisteredUsers;
  }
  const set = new Set<string>();
  try {
    if (fs.existsSync(REGISTERED_USERS_FILE)) {
      const raw = fs.readFileSync(REGISTERED_USERS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as { registeredIds?: unknown };
      if (Array.isArray(parsed.registeredIds)) {
        for (const id of parsed.registeredIds) {
          if (typeof id === 'string' && id.trim()) {
            set.add(id);
          }
        }
      }
    }
  } catch {
    // Fall back to in-memory registry if disk read fails
  }
  globalStore.__oauthRegisteredUsers = set;
  return set;
}

function persistRegisteredUsersSet(set: Set<string>): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${REGISTERED_USERS_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify({ registeredIds: Array.from(set) }, null, 2),
      'utf8'
    );
    fs.renameSync(tmpPath, REGISTERED_USERS_FILE);
  } catch {
    // Non-fatal in read-only environments; in-memory registry stays active
  }
}

export function isAccountRegistered(userId: string): boolean {
  return loadRegisteredUsersSet().has(userId);
}

export function registerAccount(userId: string): void {
  const set = loadRegisteredUsersSet();
  if (!set.has(userId)) {
    set.add(userId);
    persistRegisteredUsersSet(set);
  }
}

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';
export const AUTH_ERROR_COOKIE_NAME = 'oauth_auth_error';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  return Boolean(originHeader && originHeader === getExpectedOrigin());
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function base64UrlEncode(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function createOAuthState(
  provider: OAuthProvider,
  mode: AuthMode
): { state: string; nonce: string; codeChallenge: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
  const codeChallenge = base64UrlEncode(
    crypto.createHash('sha256').update(codeVerifier, 'utf8').digest()
  );

  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    provider,
    mode,
    codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, nonce, codeChallenge };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): PendingStateEntry | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return null;
  }
  return entry;
}

function loadPersistedSessionsMap(): Map<string, PersistedSessionEntry> {
  if (globalStore.__oauthPersistedSessions) {
    return globalStore.__oauthPersistedSessions;
  }
  const map = new Map<string, PersistedSessionEntry>();
  const now = Date.now();
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      const raw = fs.readFileSync(SESSIONS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as { sessions?: Record<string, PersistedSessionEntry> };
      if (parsed && parsed.sessions && typeof parsed.sessions === 'object') {
        for (const [tokenHash, entry] of Object.entries(parsed.sessions)) {
          if (
            typeof tokenHash === 'string' &&
            entry &&
            entry.user &&
            typeof entry.user.id === 'string' &&
            typeof entry.expiresAt === 'number' &&
            entry.expiresAt > now
          ) {
            map.set(tokenHash, {
              user: entry.user,
              expiresAt: entry.expiresAt,
            });
          }
        }
      }
    }
  } catch {
    // Fall back to empty map if disk read fails
  }
  globalStore.__oauthPersistedSessions = map;
  return map;
}

function persistSessionsMap(map: Map<string, PersistedSessionEntry>): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${SESSIONS_FILE}.${process.pid}.tmp`;
    const serialized: Record<string, PersistedSessionEntry> = {};
    for (const [tokenHash, entry] of map.entries()) {
      serialized[tokenHash] = entry;
    }
    fs.writeFileSync(tmpPath, JSON.stringify({ sessions: serialized }, null, 2), 'utf8');
    fs.renameSync(tmpPath, SESSIONS_FILE);
  } catch {
    // Non-fatal in read-only environments; in-memory sessions stay active
  }
}

export function saveSession(sessionId: string, user: AuthUser, accessToken: string): void {
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    user,
    accessToken,
    expiresAt,
  });

  const persisted = loadPersistedSessionsMap();
  for (const [key, entry] of persisted.entries()) {
    if (entry.expiresAt <= now) persisted.delete(key);
  }
  while (persisted.size >= MAX_SESSIONS) {
    const oldestKey = persisted.keys().next().value;
    if (!oldestKey) break;
    persisted.delete(oldestKey);
  }
  persisted.set(sha256Hex(sessionId), { user, expiresAt });
  persistSessionsMap(persisted);
}

export function getSession(sessionId: string | undefined): SessionEntry | null {
  if (!sessionId) return null;
  const now = Date.now();
  const inMemory = sessions.get(sessionId);
  if (inMemory) {
    if (inMemory.expiresAt <= now) {
      sessions.delete(sessionId);
      const persisted = loadPersistedSessionsMap();
      if (persisted.delete(sha256Hex(sessionId))) {
        persistSessionsMap(persisted);
      }
      return null;
    }
    return inMemory;
  }

  const persisted = loadPersistedSessionsMap();
  const sessionHash = sha256Hex(sessionId);
  const stored = persisted.get(sessionHash);
  if (!stored) return null;
  if (stored.expiresAt <= now) {
    persisted.delete(sessionHash);
    persistSessionsMap(persisted);
    return null;
  }
  return {
    user: stored.user,
    accessToken: '',
    expiresAt: stored.expiresAt,
  };
}

export function deleteSession(sessionId: string | undefined): void {
  if (!sessionId) return;
  sessions.delete(sessionId);
  const persisted = loadPersistedSessionsMap();
  if (persisted.delete(sha256Hex(sessionId))) {
    persistSessionsMap(persisted);
  }
}

export function sanitizeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return undefined;
}

export function getProviderCredentials(provider: OAuthProvider): {
  clientId: string;
  clientSecret: string;
} {
  switch (provider) {
    case 'google':
      return {
        clientId: (process.env['GOOGLE_CLIENT_ID'] || '').trim(),
        clientSecret: (process.env['GOOGLE_CLIENT_SECRET'] || '').trim(),
      };
    case 'github':
      return {
        clientId: (process.env['GITHUB_CLIENT_ID'] || '').trim(),
        clientSecret: (process.env['GITHUB_CLIENT_SECRET'] || '').trim(),
      };
  }
}

export function buildProviderAuthorizeUrl(
  provider: OAuthProvider,
  clientId: string,
  redirectUri: string,
  state: string,
  codeChallenge: string,
  mode: AuthMode
): string {
  if (provider === 'google') {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      prompt: mode === 'sign-up' ? 'consent select_account' : 'select_account',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'read:user user:email',
    state,
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function exchangeCodeAndFetchUser(
  provider: OAuthProvider,
  code: string,
  codeVerifier: string,
  redirectUri: string
): Promise<{ user: AuthUser; accessToken: string }> {
  const { clientId, clientSecret } = getProviderCredentials(provider);
  if (!clientId || !clientSecret) {
    throw new Error(`Thiếu cấu hình OAuth cho ${provider}.`);
  }

  if (provider === 'google') {
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Google token exchange failed');
    }

    const profileResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/json',
      },
    });
    if (!profileResp.ok) {
      throw new Error('Không thể lấy thông tin tài khoản Google.');
    }
    const profile = (await profileResp.json()) as {
      sub?: string;
      name?: string;
      email?: string;
      picture?: string;
    };

    return {
      accessToken: tokenData.access_token,
      user: {
        id: `google:${profile.sub || crypto.randomUUID()}`,
        provider: 'google',
        name: (profile.name || profile.email || 'Người dùng Google').trim(),
        email: typeof profile.email === 'string' ? profile.email : undefined,
        avatarUrl: sanitizeAvatarUrl(profile.picture),
      },
    };
  }

  // GitHub
  const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });

  const tokenData = (await tokenResp.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!tokenResp.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description || tokenData.error || 'GitHub token exchange failed'
    );
  }

  const ghHeaders = {
    Authorization: `Bearer ${tokenData.access_token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'margin-notes-app',
  };

  const userResp = await fetch('https://api.github.com/user', { headers: ghHeaders });
  if (!userResp.ok) {
    throw new Error('Không thể lấy thông tin tài khoản GitHub.');
  }
  const ghUser = (await userResp.json()) as {
    id?: number;
    login?: string;
    name?: string | null;
    email?: string | null;
    avatar_url?: string;
  };

  let email = typeof ghUser.email === 'string' && ghUser.email ? ghUser.email : undefined;
  if (!email) {
    try {
      const emailsResp = await fetch('https://api.github.com/user/emails', { headers: ghHeaders });
      if (emailsResp.ok) {
        const emails = (await emailsResp.json()) as Array<{
          email: string;
          primary?: boolean;
          verified?: boolean;
        }>;
        const preferred =
          emails.find((e) => e.primary && e.verified) ||
          emails.find((e) => e.primary) ||
          emails.find((e) => e.verified) ||
          emails[0];
        if (preferred?.email) email = preferred.email;
      }
    } catch {
      // optional email fetch
    }
  }

  return {
    accessToken: tokenData.access_token,
    user: {
      id: `github:${ghUser.id ?? crypto.randomUUID()}`,
      provider: 'github',
      name: (ghUser.name || ghUser.login || email || 'Người dùng GitHub').trim(),
      email,
      avatarUrl: sanitizeAvatarUrl(ghUser.avatar_url),
    },
  };
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Đăng nhập thất bại.' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Xác thực thành công. Đang chuyển hướng về trang chủ...'
    : 'Xác thực không thành công. Bạn có thể đóng cửa sổ này và thử lại.';

  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Xác thực tài khoản — margin</title>
  </head>
  <body style="font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #0f172a; background: #f8fafc;">
    <p id="status" style="font-size: 14px; line-height: 1.5;">${statusText}</p>
    <script>
      (function () {
        var msg = ${safeJson};
        var statusEl = document.getElementById('status');
        if (msg.type === 'OAUTH_AUTH_ERROR' && msg.error && statusEl) {
          statusEl.textContent = msg.error + ' Bạn có thể đóng cửa sổ này.';
        }
        try {
          if (typeof BroadcastChannel !== 'undefined') {
            var bc = new BroadcastChannel('margin_oauth_channel');
            bc.postMessage(msg);
            bc.close();
          }
        } catch (e) {}
        if (window.opener) {
          try {
            window.opener.postMessage(msg, window.location.origin);
          } catch (e) {}
          window.close();
        } else if (msg.type === 'OAUTH_AUTH_SUCCESS') {
          window.close();
          setTimeout(function () {
            if (!window.closed) {
              window.location.replace('/');
            }
          }, 250);
        } else {
          window.close();
        }
      })();
    </script>
  </body>
</html>`;
}
