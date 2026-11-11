import { NextRequest, NextResponse } from 'next/server';
import {
  AUTH_COOKIE_NAME,
  createSession,
  validateMasterPassword,
  checkBruteForceLock,
  recordAuthAttempt,
} from '@/lib/auth';

export async function POST(req: NextRequest) {
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : '127.0.0.1';

  try {
    // 1. Check IP rate-limiting & brute force lock
    const bruteLock = checkBruteForceLock(ip);
    if (!bruteLock.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: `IP đã bị khóa tạm thời ${bruteLock.remainingLockMinutes || 15} phút do nhập sai quá 5 lần. Vui lòng thử lại sau!`,
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { password } = body;

    if (!password || typeof password !== 'string' || !password.trim()) {
      return NextResponse.json(
        { success: false, message: 'Vui lòng nhập Khóa Quản Trị (Master Key).' },
        { status: 400 }
      );
    }

    // 2. Validate Master Password with timing-safe comparison
    const isValid = validateMasterPassword(password.trim());

    if (!isValid) {
      recordAuthAttempt(ip, false);
      const updatedLock = checkBruteForceLock(ip);
      if (!updatedLock.allowed) {
        return NextResponse.json(
          {
            success: false,
            message: 'Sai mật khẩu quá 5 lần! IP đã bị khóa 15 phút để bảo vệ hệ thống.',
          },
          { status: 429 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          message: 'Khóa Quản Trị (Master Key) không chính xác!',
        },
        { status: 401 }
      );
    }

    // 3. Success: Reset rate limit & create JWT session
    recordAuthAttempt(ip, true);
    const { token, expiresAt } = await createSession('master_admin', 'admin', 'Jerry Khanh');

    // 4. Set HttpOnly secure session cookie
    const isProduction = process.env.NODE_ENV === 'production';
    const isHttps = req.headers.get('x-forwarded-proto') === 'https' || req.nextUrl.protocol === 'https:';

    const response = NextResponse.json({
      success: true,
      message: 'Mở khóa hệ thống thành công!',
      user: {
        id: 'master_admin',
        fullName: 'Jerry Khanh',
        role: 'admin',
      },
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: isProduction || isHttps,
      sameSite: 'lax',
      path: '/',
      expires: expiresAt,
    });

    return response;
  } catch (err: any) {
    console.error('Lỗi xử lý đăng nhập Master Key:', err);
    return NextResponse.json(
      { success: false, message: 'Lỗi máy chủ khi xác thực. Vui lòng thử lại!' },
      { status: 500 }
    );
  }
}
