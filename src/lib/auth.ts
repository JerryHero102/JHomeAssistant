import { SignJWT, jwtVerify } from 'jose';
import crypto from 'crypto';
import { db } from './db';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'smart_home_assistant_master_jwt_secret_key_2026_super_secure'
);

export const AUTH_COOKIE_NAME = 'ha_auth_session';
const SESSION_EXPIRATION_SECONDS = 7 * 24 * 60 * 60; // 7 days

export interface JWTPayloadData {
  userId: string;
  role: string;
  fullName: string;
  jti: string;
}

/**
 * Creates and signs a new JWT session token and registers in PostgreSQL sessions table
 */
export async function createSession(
  userId: string,
  role: string,
  fullName: string,
  ipAddress: string = '',
  userAgent: string = ''
): Promise<{ token: string; expiresAt: Date }> {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_EXPIRATION_SECONDS * 1000);

  const token = await new SignJWT({ userId, role, fullName, jti })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_EXPIRATION_SECONDS}s`)
    .sign(JWT_SECRET);

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  // Register session in PostgreSQL
  try {
    await db.query(
      `INSERT INTO sessions (user_id, token_hash, ip_address, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, tokenHash, ipAddress, userAgent, expiresAt]
    );
  } catch (err) {
    console.error('[Auth] Error registering session:', err);
  }

  return { token, expiresAt };
}

/**
 * Verifies JWT token and checks if revoked in PostgreSQL
 */
export async function verifySession(token: string): Promise<JWTPayloadData | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (!payload || !payload.userId) return null;

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    // Verify session is active and not revoked in database
    const sessionRes = await db.query(
      'SELECT id, is_revoked FROM sessions WHERE token_hash = $1 AND expires_at > NOW()',
      [tokenHash]
    );

    if (sessionRes.rows.length === 0 || sessionRes.rows[0].is_revoked) {
      return null;
    }

    return {
      userId: payload.userId as string,
      role: (payload.role as string) || 'admin',
      fullName: (payload.fullName as string) || 'User',
      jti: (payload.jti as string) || '',
    };
  } catch {
    return null;
  }
}

/**
 * Revokes an active session in database (Logout)
 */
export async function revokeSession(token: string) {
  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await db.query('UPDATE sessions SET is_revoked = TRUE WHERE token_hash = $1', [tokenHash]);
  } catch (err) {
    console.error('[Auth] Error revoking session:', err);
  }
}
