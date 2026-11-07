import { NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, verifySession } from '@/lib/auth';
import { db } from '@/lib/db';
import { decryptText } from '@/lib/crypto';

export async function GET(req: NextRequest) {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ success: false, message: 'Chưa đăng nhập' }, { status: 401 });
  }

  const session = await verifySession(token);
  if (!session) {
    return NextResponse.json({ success: false, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn' }, { status: 401 });
  }

  try {
    const userRes = await db.query(
      'SELECT id, encrypted_email, full_name, role, created_at FROM users WHERE id = $1',
      [session.userId]
    );

    if (userRes.rows.length === 0) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy tài khoản' }, { status: 404 });
    }

    const user = userRes.rows[0];
    const decryptedEmail = decryptText(user.encrypted_email);

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: decryptedEmail,
        fullName: user.full_name,
        role: user.role,
        createdAt: user.created_at,
      },
    });
  } catch {
    return NextResponse.json({ success: false, message: 'Lỗi truy vấn thông tin người dùng' }, { status: 500 });
  }
}
