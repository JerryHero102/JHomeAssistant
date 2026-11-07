import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashEmail, verifyPassword } from '@/lib/crypto';
import { createSession, AUTH_COOKIE_NAME } from '@/lib/auth';
import { checkRateLimit, recordFailedAttempt, recordSuccessfulLogin, logAuthAudit } from '@/lib/rateLimit';

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1';
  const userAgent = req.headers.get('user-agent') || '';

  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Vui lòng nhập đầy đủ Email và Mật khẩu' },
        { status: 400 }
      );
    }

    const emailHash = hashEmail(email);

    // 1. Check Rate Limiting & Lockout
    const rateCheck = await checkRateLimit(ip, emailHash);
    if (!rateCheck.allowed) {
      await logAuthAudit('rate_limited', ip, userAgent, null, { emailHash });
      return NextResponse.json(
        {
          success: false,
          message: 'Tài khoản hoặc IP đã bị tạm khóa 15 phút do nhập sai mật khẩu quá 5 lần liên tiếp để bảo vệ an ninh!',
          lockedUntil: rateCheck.lockedUntil,
        },
        { status: 429 }
      );
    }

    // 2. Query user by blind index email hash
    const userRes = await db.query(
      'SELECT id, password_hash, full_name, role, locked_until FROM users WHERE email_hash = $1',
      [emailHash]
    );

    if (userRes.rows.length === 0) {
      await recordFailedAttempt(emailHash, ip, userAgent);
      return NextResponse.json(
        { success: false, message: 'Email hoặc Mật khẩu không chính xác' },
        { status: 401 }
      );
    }

    const user = userRes.rows[0];

    // Check if account is locked
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return NextResponse.json(
        {
          success: false,
          message: 'Tài khoản đang bị tạm khóa để bảo vệ an ninh. Vui lòng thử lại sau!',
        },
        { status: 429 }
      );
    }

    // 3. Verify Password Hash (Bcrypt)
    const isMatch = await verifyPassword(password, user.password_hash);
    if (!isMatch) {
      await recordFailedAttempt(emailHash, ip, userAgent);
      return NextResponse.json(
        { success: false, message: 'Email hoặc Mật khẩu không chính xác' },
        { status: 401 }
      );
    }

    // 4. Successful Authentication: Reset attempts & Create Session
    await recordSuccessfulLogin(user.id, emailHash, ip, userAgent);
    const { token, expiresAt } = await createSession(user.id, user.role, user.full_name, ip, userAgent);

    // 5. Set Secure HttpOnly Cookie
    const isProduction = process.env.NODE_ENV === 'production';
    const isHttps = req.headers.get('x-forwarded-proto') === 'https' || req.nextUrl.protocol === 'https:';

    const response = NextResponse.json({
      success: true,
      message: 'Đăng nhập thành công!',
      user: {
        id: user.id,
        fullName: user.full_name,
        role: user.role,
      },
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: isProduction || isHttps,
      sameSite: 'strict',
      path: '/',
      expires: expiresAt,
    });

    return response;
  } catch (err) {
    console.error('[Login API] Error:', err);
    return NextResponse.json(
      { success: false, message: 'Đã xảy ra lỗi hệ thống khi xử lý đăng nhập' },
      { status: 500 }
    );
  }
}
