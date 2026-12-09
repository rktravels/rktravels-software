import {
  AuthSessionData,
  createSignedSessionToken,
  verifySignedSessionToken,
} from "./security";

export const AUTH_COOKIE_NAME = "rk_auth_session";
export const AUTH_STORAGE_KEY = "rk_auth_user_session";

// 7 days session duration
export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

function writeSessionCookie(token: string, maxAgeSec: number): void {
  if (typeof document === "undefined") return;
  const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${AUTH_COOKIE_NAME}=${encodeURIComponent(
    token
  )}; path=/; max-age=${maxAgeSec}; SameSite=Lax${secureFlag}`;
}

function readRawCookieOnly(): string | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie.split(";");
  for (const c of cookies) {
    const trimmed = c.trim();
    if (trimmed.startsWith(`${AUTH_COOKIE_NAME}=`)) {
      const val = trimmed.substring(AUTH_COOKIE_NAME.length + 1);
      return decodeURIComponent(val);
    }
  }
  return null;
}

export async function saveAuthSession(
  session: Omit<AuthSessionData, "expiresAt">,
  durationMs: number = SESSION_DURATION_MS
): Promise<string> {
  const fullSession: AuthSessionData = {
    ...session,
    expiresAt: Date.now() + durationMs,
  };

  const token = await createSignedSessionToken(fullSession);

  if (typeof document !== "undefined") {
    const maxAgeSec = Math.floor(durationMs / 1000);
    writeSessionCookie(token, maxAgeSec);

    // Also store in localStorage as client fallback
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, token);
    } catch {
      // ignore
    }
  }

  return token;
}

export function getClientSessionCookie(): string | null {
  if (typeof document === "undefined") return null;

  const cookieVal = readRawCookieOnly();
  if (cookieVal) return cookieVal;

  // Fallback to localStorage
  try {
    const local = localStorage.getItem(AUTH_STORAGE_KEY);
    if (local) return local;
  } catch {
    // ignore
  }

  return null;
}

export async function getClientSession(): Promise<AuthSessionData | null> {
  const cookieToken = readRawCookieOnly();
  if (cookieToken) {
    const parsedCookie = await verifySignedSessionToken(cookieToken);
    if (parsedCookie) return parsedCookie;
  }

  // Fallback to localStorage; if valid, re-sync cookie so server middleware/proxy sees it too
  let localToken: string | null = null;
  try {
    localToken = localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    localToken = null;
  }

  if (!localToken) return null;

  const parsedLocal = await verifySignedSessionToken(localToken);
  if (!parsedLocal) {
    clearClientSession();
    return null;
  }

  const remainingSec = Math.max(
    60,
    Math.floor((parsedLocal.expiresAt - Date.now()) / 1000)
  );
  writeSessionCookie(localToken, remainingSec);
  return parsedLocal;
}

export function clearClientSession(): void {
  if (typeof document !== "undefined") {
    const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${AUTH_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax${secureFlag}`;
    document.cookie = `${AUTH_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
