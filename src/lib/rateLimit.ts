import { db } from './db';

interface RateLimitResult {
  allowed: boolean;
  remainingAttempts: number;
  lockedUntil?: Date;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

/**
 * Checks rate limits and locks on IP / user attempts
 */
export async function checkRateLimit(ip: string, emailHash?: string): Promise<RateLimitResult> {
  try {
    // 1. Check if user is locked out
    if (emailHash) {
      const userRes = await db.query(
        'SELECT locked_until, failed_attempts FROM users WHERE email_hash = $1',
        [emailHash]
      );
      if (userRes.rows.length > 0) {
        const user = userRes.rows[0];
        if (user.locked_until && new Date(user.locked_until) > new Date()) {
          return {
            allowed: false,
            remainingAttempts: 0,
            lockedUntil: new Date(user.locked_until),
          };
        }
      }
    }

    // 2. Check failed attempts by IP in the last 15 minutes
    const ipRes = await db.query(
      `SELECT COUNT(*) as count FROM auth_audit_logs
       WHERE ip_address = $1 AND event_type = 'login_failed'
       AND created_at > NOW() - INTERVAL '15 minutes'`,
      [ip]
    );

    const failedCount = parseInt(ipRes.rows[0]?.count || '0', 10);
    if (failedCount >= MAX_FAILED_ATTEMPTS) {
      return {
        allowed: false,
        remainingAttempts: 0,
        lockedUntil: new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000),
      };
    }

    return {
      allowed: true,
      remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - failedCount),
    };
  } catch {
    return { allowed: true, remainingAttempts: 5 };
  }
}

/**
 * Records an audit log event in PostgreSQL
 */
export async function logAuthAudit(
  eventType: 'login_success' | 'login_failed' | 'rate_limited' | 'logout' | 'unauthorized_api',
  ip: string,
  userAgent: string = '',
  userId: string | null = null,
  details: Record<string, unknown> = {}
) {
  try {
    await db.query(
      `INSERT INTO auth_audit_logs (event_type, ip_address, user_agent, user_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [eventType, ip, userAgent, userId, JSON.stringify(details)]
    );
  } catch (err) {
    console.error('[AuditLog] Error logging event:', err);
  }
}

/**
 * Handles failed login attempt and locks account if threshold exceeded
 */
export async function recordFailedAttempt(emailHash: string, ip: string, userAgent: string) {
  try {
    await logAuthAudit('login_failed', ip, userAgent, null, { emailHash });

    const res = await db.query(
      `UPDATE users
       SET failed_attempts = failed_attempts + 1,
           locked_until = CASE
             WHEN failed_attempts + 1 >= 5 THEN NOW() + INTERVAL '15 minutes'
             ELSE locked_until
           END
       WHERE email_hash = $1
       RETURNING failed_attempts, locked_until`,
      [emailHash]
    );

    return res.rows[0];
  } catch {
    return null;
  }
}

/**
 * Resets failed attempts on successful login
 */
export async function recordSuccessfulLogin(userId: string, emailHash: string, ip: string, userAgent: string) {
  try {
    await db.query(
      `UPDATE users
       SET failed_attempts = 0,
           locked_until = NULL,
           last_login_at = NOW()
       WHERE id = $1`,
      [userId]
    );

    await logAuthAudit('login_success', ip, userAgent, userId, { emailHash });
  } catch (err) {
    console.error('[Auth] Error recording login success:', err);
  }
}
