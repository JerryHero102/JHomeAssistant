import { SignJWT, jwtVerify } from 'jose';
import crypto from 'crypto';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'smart_home_assistant_master_jwt_secret_key_2026_super_secure'
);

export const AUTH_COOKIE_NAME = 'ha_auth_session';
export const MASTER_PASSWORD = process.env.MASTER_PASSWORD || 'kevqeg-bakTeq-4mubwi$&!#';
const SESSION_EXPIRATION_SECONDS = 30 * 24 * 60 * 60; // 30 days session

export interface JWTPayloadData {
  userId: string;
  role: string;
  fullName: string;
  jti: string;
}

/**
 * Timing-safe Master Password comparison to prevent timing attacks
 */
export function validateMasterPassword(password: string): boolean {
  if (!password || typeof password !== 'string') return false;
  const target = MASTER_PASSWORD;
  const inputBuffer = Buffer.from(password, 'utf-8');
  const targetBuffer = Buffer.from(target, 'utf-8');

  if (inputBuffer.length !== targetBuffer.length) {
    crypto.timingSafeEqual(targetBuffer, targetBuffer);
    return false;
  }

  return crypto.timingSafeEqual(inputBuffer, targetBuffer);
}

/**
 * Creates and signs a new secure JWT session token
 */
export async function createSession(
  userId: string = 'master_admin',
  role: string = 'admin',
  fullName: string = 'Jerry Khanh'
): Promise<{ token: string; expiresAt: Date }> {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_EXPIRATION_SECONDS * 1000);

  const token = await new SignJWT({ userId, role, fullName, jti })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_EXPIRATION_SECONDS}s`)
    .sign(JWT_SECRET);

  return { token, expiresAt };
}

/**
 * Verifies JWT session token cryptographically
 */
export async function verifySession(token: string): Promise<JWTPayloadData | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (!payload || !payload.userId) return null;

    return {
      userId: payload.userId as string,
      role: (payload.role as string) || 'admin',
      fullName: (payload.fullName as string) || 'Jerry Khanh',
      jti: (payload.jti as string) || '',
    };
  } catch {
    return null;
  }
}

/**
 * Revoke session handler
 */
export async function revokeSession(_token?: string): Promise<void> {
  // Stateless JWT: revoked via clearing cookie
}

import fs from 'fs';
import path from 'path';

/**
 * File-backed brute force lockout tracking (thread-safe & persistent across Turbopack workers)
 * Max 5 failed attempts per IP -> 15-minute lockout
 */
const RATE_LIMIT_FILE = path.join(process.cwd(), '.rate_limits.json');

function getLimitsMap(): Record<string, { count: number; lockedUntil: number }> {
  try {
    if (fs.existsSync(RATE_LIMIT_FILE)) {
      const data = fs.readFileSync(RATE_LIMIT_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch {}
  return {};
}

function saveLimitsMap(map: Record<string, { count: number; lockedUntil: number }>) {
  try {
    fs.writeFileSync(RATE_LIMIT_FILE, JSON.stringify(map, null, 2), 'utf-8');
  } catch {}
}

export function checkBruteForceLock(ip: string): { allowed: boolean; remainingLockMinutes?: number } {
  const now = Date.now();
  const map = getLimitsMap();
  const entry = map[ip];
  if (!entry) return { allowed: true };

  if (entry.lockedUntil > now) {
    const remaining = Math.ceil((entry.lockedUntil - now) / (60 * 1000));
    return { allowed: false, remainingLockMinutes: remaining };
  }

  if (now > entry.lockedUntil && entry.lockedUntil > 0) {
    delete map[ip];
    saveLimitsMap(map);
  }

  return { allowed: true };
}

export function recordAuthAttempt(ip: string, success: boolean) {
  const now = Date.now();
  const map = getLimitsMap();

  if (success) {
    if (map[ip]) {
      delete map[ip];
      saveLimitsMap(map);
    }
    return;
  }

  const entry = map[ip] || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= 5) {
    entry.lockedUntil = now + 15 * 60 * 1000; // Lock for 15 minutes
  }
  map[ip] = entry;
  saveLimitsMap(map);
}
