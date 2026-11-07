import { NextResponse } from 'next/server';
import { deviceStore } from '@/lib/deviceStore';
import { haClient } from '@/lib/homeAssistantClient';
import { mideaCloud } from '@/lib/mideaCloud';
import { mideaLan } from '@/lib/mideaLan';
import { ACState } from '@/types/ac';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { deviceId, updates } = body as { deviceId: string; updates: Partial<ACState> };

    if (!deviceId || !updates) {
      return NextResponse.json(
        { success: false, message: 'Thiếu deviceId hoặc updates' },
        { status: 400 }
      );
    }

    const device = deviceStore.get(deviceId);
    if (!device) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy thiết bị' },
        { status: 404 }
      );
    }

    let syncedDevice: ACState | null = null;
    let syncSource = 'local';

    // 1. Thử gửi trực tiếp qua mạng nội bộ LAN (Port 6444)
    if (deviceId.startsWith('comfee-real') || device.connectionType === 'midea_cloud') {
      try {
        const lanResult = await mideaLan.sendControlCommand(updates);
        if (lanResult) {
          syncedDevice = deviceStore.add(lanResult);
          syncSource = 'lan_hardware';
        }
      } catch (err) {
        console.warn('Gửi qua Midea LAN không thành công, thử kênh khác...', err);
      }
    }

    // 2. Nếu LAN thất bại và có kết nối Midea Cloud, gửi qua Cloud
    if (!syncedDevice && device.connectionType === 'midea_cloud') {
      try {
        const cloudOk = await mideaCloud.sendCommand(deviceId, updates);
        if (cloudOk) {
          syncSource = 'midea_cloud';
        }
      } catch (err) {
        console.warn('Gửi qua Midea Cloud không thành công:', err);
      }
    }

    // 3. Nếu kết nối qua Home Assistant
    if (device.connectionType === 'home_assistant') {
      try {
        if (updates.power !== undefined) {
          await haClient.setHVACMode(
            deviceId,
            updates.power ? (updates.mode || device.mode) : 'off'
          );
        }
        if (updates.targetTemp !== undefined) {
          await haClient.setTemperature(deviceId, updates.targetTemp);
        }
        if (updates.fanSpeed !== undefined) {
          await haClient.setFanMode(deviceId, updates.fanSpeed);
        }

        const haState = await haClient.getClimateState(deviceId);
        if (haState) {
          syncedDevice = deviceStore.update(deviceId, haState);
          syncSource = 'home_assistant';
        }
      } catch (err) {
        console.warn('Gửi qua Home Assistant lỗi:', err);
      }
    }

    // 4. Nếu chưa có kết quả phản hồi từ phần cứng thật, cập nhật bộ nhớ tạm
    if (!syncedDevice) {
      syncedDevice = deviceStore.update(deviceId, updates);
    }

    return NextResponse.json({
      success: true,
      message:
        syncSource === 'lan_hardware'
          ? 'Đã đồng bộ nhiệt độ & trạng thái trực tiếp với máy lạnh!'
          : 'Đã ghi nhận lệnh điều khiển máy lạnh!',
      syncSource,
      device: syncedDevice,
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      { success: false, message: error.message || 'Lỗi điều khiển thiết bị' },
      { status: 500 }
    );
  }
}
