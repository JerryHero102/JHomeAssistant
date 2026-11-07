import { NextResponse } from 'next/server';
import { mideaCloud } from '@/lib/mideaCloud';
import { haClient } from '@/lib/homeAssistantClient';
import { deviceStore } from '@/lib/deviceStore';
import { CloudCredentials } from '@/types/ac';

export async function POST(req: Request) {
  try {
    const creds: CloudCredentials = await req.json();

    if (creds.type === 'home_assistant') {
      if (!creds.haUrl || !creds.haToken) {
        return NextResponse.json({ success: false, message: 'Vui lòng nhập URL và Access Token của Home Assistant.' }, { status: 400 });
      }

      haClient.configure(creds.haUrl, creds.haToken);
      const test = await haClient.testConnection();

      if (test.success && creds.haEntityId) {
        const haDeviceState = await haClient.getClimateState(creds.haEntityId);
        if (haDeviceState) {
          deviceStore.add({
            id: creds.haEntityId,
            name: haDeviceState.name || 'Máy Lạnh Comfee (HA)',
            room: 'Phòng Khách',
            model: 'Comfee qua Home Assistant',
            online: haDeviceState.online ?? true,
            power: haDeviceState.power ?? true,
            targetTemp: haDeviceState.targetTemp ?? 24,
            indoorTemp: haDeviceState.indoorTemp ?? 26,
            outdoorTemp: 33,
            indoorHumidity: 55,
            mode: haDeviceState.mode || 'cool',
            fanSpeed: haDeviceState.fanSpeed || 'auto',
            swingVertical: haDeviceState.swingVertical ?? false,
            swingHorizontal: haDeviceState.swingHorizontal ?? false,
            eco: haDeviceState.eco ?? false,
            turbo: haDeviceState.turbo ?? false,
            sleep: false,
            screenDisplay: true,
            buzzerFeedback: true,
            filterCleanliness: 95,
            powerUsageWatts: 580,
            energyTodayKwh: 2.5,
            timerMinutesRemaining: null,
            connectionType: 'home_assistant',
            lastUpdated: new Date().toISOString(),
          });
        }
      }

      return NextResponse.json(test);
    }

    if (creds.type === 'midea_cloud') {
      const result = await mideaCloud.login(creds);

      if (result.success && result.appliances && result.appliances.length > 0) {
        // Add discovered appliances to store
        for (const app of result.appliances) {
          if (app.id) {
            deviceStore.add({
              id: app.id,
              name: app.name || 'Máy Lạnh Comfee Cloud',
              room: app.room || 'Phòng Khách',
              model: app.model || 'Comfee Smart Inverter',
              online: app.online ?? true,
              power: true,
              targetTemp: 24,
              indoorTemp: 26.0,
              outdoorTemp: 33.0,
              indoorHumidity: 58,
              mode: 'cool',
              fanSpeed: 'auto',
              swingVertical: true,
              swingHorizontal: false,
              eco: false,
              turbo: false,
              sleep: false,
              screenDisplay: true,
              buzzerFeedback: true,
              filterCleanliness: 96,
              powerUsageWatts: 600,
              energyTodayKwh: 2.1,
              timerMinutesRemaining: null,
              connectionType: 'midea_cloud',
              lastUpdated: new Date().toISOString(),
            });
          }
        }
      }

      return NextResponse.json(result);
    }

    if (creds.type === 'demo') {
      deviceStore.reset();
      return NextResponse.json({
        success: true,
        message: 'Đã kích hoạt Chế độ Mô phỏng Comfee (Simulator Mode) với các kịch bản thực tế.',
      });
    }

    return NextResponse.json({ success: false, message: 'Kiểu kết nối không hợp lệ' }, { status: 400 });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ success: false, message: error.message || 'Lỗi kết nối máy chủ' }, { status: 500 });
  }
}
