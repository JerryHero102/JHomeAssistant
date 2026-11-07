import { NextResponse } from 'next/server';
import { deviceStore } from '@/lib/deviceStore';
import { mideaLan } from '@/lib/mideaLan';

let lastQueryTime = 0;
let isQuerying = false;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const isForce = searchParams.get('force') === 'true' || searchParams.get('refresh') === 'true';

  // Force direct query to Comfee hardware on button click
  if (isForce) {
    try {
      const realAC = await mideaLan.queryRealAC();
      if (realAC) {
        deviceStore.add(realAC);
        return NextResponse.json({
          success: true,
          devices: deviceStore.getAll(),
          refreshed: true,
          message: 'Đã cập nhật dữ liệu mới nhất từ máy lạnh Comfee!',
        });
      }
    } catch (err: any) {
      console.error('Lỗi khi force query Comfee AC:', err);
    }
  }

  const now = Date.now();

  // Non-blocking async background sync with real AC hardware every 5 seconds
  if (!isQuerying && now - lastQueryTime > 5000) {
    isQuerying = true;
    lastQueryTime = now;
    mideaLan.queryRealAC()
      .then((realAC) => {
        if (realAC) {
          deviceStore.add(realAC);
        }
      })
      .catch(() => {})
      .finally(() => {
        isQuerying = false;
      });
  }

  // Return the current state
  const devices = deviceStore.getAll();
  return NextResponse.json({
    success: true,
    devices,
  });
}
