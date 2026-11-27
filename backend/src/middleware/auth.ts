import type { NextFunction, Request, Response } from "express";
import { getAccountIdBySessionToken } from "../lib/auth";
import { ActorProfile, DomainError, getActorProfile } from "../lib/domain";

export const SESSION_COOKIE_NAME = "jelantahku_session";

declare global {
  namespace Express {
    interface Request {
      actor?: ActorProfile | null;
      sessionToken?: string | null;
    }
  }
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  return typeof cookieToken === "string" && cookieToken.trim() ? cookieToken.trim() : null;
}

export function setSessionCookie(res: Response, rawToken: string): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

export async function attachActor(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    req.sessionToken = token;
    if (!token) {
      req.actor = null;
      return next();
    }
    const accountId = await getAccountIdBySessionToken(token);
    if (!accountId) {
      req.actor = null;
      return next();
    }
    req.actor = await getActorProfile(accountId);
    return next();
  } catch {
    req.actor = null;
    return next();
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.actor) {
    return next(
      new DomainError("UNAUTHENTICATED", "Silakan masuk terlebih dahulu untuk mengakses fitur ini")
    );
  }
  return next();
}
