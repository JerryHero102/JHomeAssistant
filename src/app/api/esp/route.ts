import { NextResponse } from 'next/server';
import { espService } from '@/lib/espService';

export async function GET() {
  try {
    const status = await espService.executeCommand('STATUS');
    return NextResponse.json({
      success: true,
      data: status,
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      { success: false, message: error.message || 'Lỗi đọc trạng thái ESP32' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = (body.action || '').toUpperCase();

    if (action === 'SCREEN' && body.text) {
      const result = await espService.executeCommand(`SCREEN:${body.text}`);
      return NextResponse.json({
        success: true,
        message: `Đã cập nhật màn hình OLED: ${body.text}!`,
        data: result,
      });
    }

    if (!['ON', 'OFF', 'TOGGLE', 'BLINK', 'STATUS', 'SCREEN', 'RELAY_ON', 'RELAY_OFF', 'RELAY_TOGGLE', 'AUTO_ON', 'AUTO_OFF', 'AUTO_TOGGLE'].includes(action)) {
      return NextResponse.json(
        { success: false, message: 'Lệnh không hợp lệ (hỗ trợ ON, OFF, TOGGLE, BLINK, STATUS, SCREEN, RELAY_ON/OFF/TOGGLE, AUTO_ON/OFF/TOGGLE)' },
        { status: 400 }
      );
    }

    const result = await espService.executeCommand(action);
    return NextResponse.json({
      success: true,
      message: `Đã thực thi lệnh ${action} trên ESP32!`,
      data: result,
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      { success: false, message: error.message || 'Lỗi gửi lệnh tới ESP32' },
      { status: 500 }
    );
  }
}
