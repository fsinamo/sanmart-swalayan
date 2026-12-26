import crypto from 'crypto';
import { cookies } from 'next/headers';

export interface SessionUser {
  id: number;
  username: string;
  role: string;
}

const COOKIE_NAME = 'sanmart_session';

function getSecret(): string {
  return process.env.SESSION_SECRET || 'sanmart-dev-secret-change-in-production-vercel';
}

export function signSession(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + 1000 * 60 * 60 * 16 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined): SessionUser | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data.exp !== 'number' || data.exp < Date.now()) return null;
    return { id: data.id, username: data.username, role: data.role };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  return verifySession(store.get(COOKIE_NAME)?.value);
}

export function getSessionCookieName(): string {
  return COOKIE_NAME;
}

export function hasRole(user: SessionUser | null, allowed: string[]): boolean {
  if (!user) return false;
  return allowed.includes(user.role.toUpperCase());
}
