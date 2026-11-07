import { NextResponse } from 'next/server';
import { getSystemMetrics, getMetricsHistory } from '@/lib/systemMetrics';

export async function GET() {
  try {
    const metrics = getSystemMetrics();
    const history = getMetricsHistory();

    return NextResponse.json({
      success: true,
      metrics,
      history,
    });
  } catch (err) {
    console.error('[API /api/system/metrics] Error:', err);
    return NextResponse.json(
      { success: false, message: 'Lỗi khi đọc thông số phần cứng laptop' },
      { status: 500 }
    );
  }
}
