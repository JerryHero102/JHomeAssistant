import { NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, revokeSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (token) {
    await revokeSession(token);
  }

  const response = NextResponse.json({
    success: true,
    message: 'Đăng xuất thành công!',
  });

  // Clear auth cookie
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });

  return response;
}
