export const AUTH_ROLES = [
  "USER",
  "ARTIST",
  "AGENCY_ADMIN",
  "SUPER_ADMIN",
] as const;

export type AuthRole = (typeof AUTH_ROLES)[number];

export interface AuthUser {
  id: string;
  email: string;
  nickname: string;
  role: AuthRole;
  walletAddress: string | null;
  ktnBalance?: string;
}

export interface AuthSession {
  accessToken: string;
  tokenType: "Bearer";
  expiresAt: string;
  user: AuthUser;
}

const AUTH_SESSION_KEY = "ktoon.auth.session";
const AUTH_CHANGE_EVENT = "ktoon-auth-change";

const PAGE_ROLE_ACCESS = {
  dashboard: AUTH_ROLES,
  mypage: AUTH_ROLES,
  artistWorkbench: ["ARTIST"],
  agencyWorkbench: ["AGENCY_ADMIN"],
  settlement: ["AGENCY_ADMIN", "SUPER_ADMIN"],
  adminOps: ["SUPER_ADMIN"],
} as const satisfies Record<string, readonly AuthRole[]>;

export type PageAccessKey = keyof typeof PAGE_ROLE_ACCESS;

export function isAuthRole(value: unknown): value is AuthRole {
  return typeof value === "string" && AUTH_ROLES.includes(value as AuthRole);
}

export function normalizeAuthRole(value: unknown): AuthRole {
  return isAuthRole(value) ? value : "USER";
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === "undefined") return null;

  const raw = window.localStorage.getItem(AUTH_SESSION_KEY);
  if (!raw) return null;

  try {
    const session = JSON.parse(raw) as AuthSession;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      clearAuthSession();
      return null;
    }
    session.user.role = normalizeAuthRole(session.user.role);
    return session;
  } catch {
    clearAuthSession();
    return null;
  }
}

export function saveAuthSession(session: AuthSession) {
  window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_SESSION_KEY);
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function authHeaders(session = getAuthSession()): HeadersInit {
  return session
    ? { Authorization: `${session.tokenType} ${session.accessToken}` }
    : {};
}

export function hasRole(
  session: AuthSession | null,
  allowedRoles: readonly AuthRole[],
) {
  return Boolean(session && allowedRoles.includes(session.user.role));
}

export function canAccessPage(
  session: AuthSession | null,
  page: PageAccessKey,
) {
  return hasRole(session, PAGE_ROLE_ACCESS[page]);
}

export function getAllowedRoles(page: PageAccessKey) {
  return PAGE_ROLE_ACCESS[page];
}

export function getAuthChangeEventName() {
  return AUTH_CHANGE_EVENT;
}
