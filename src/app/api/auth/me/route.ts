import { NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, verifySession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ success: false, message: 'Chưa đăng nhập' }, { status: 401 });
  }

  const session = await verifySession(token);
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn' },
      { status: 401 }
    );
  }

  return NextResponse.json({
    success: true,
    user: {
      id: session.userId,
      fullName: session.fullName,
      role: session.role,
    },
  });
}
