export type ACMode = 'cool' | 'heat' | 'dry' | 'fan' | 'auto';
export type FanSpeed = 'auto' | 'silent' | 'low' | 'medium' | 'high' | 'turbo';
export type ConnectionType = 'midea_cloud' | 'home_assistant' | 'demo';

export interface ACState {
  id: string;
  name: string;
  room: string;
  model: string;
  online: boolean;
  power: boolean;
  targetTemp: number; // 16 to 31 °C
  indoorTemp: number; // e.g. 26.5 °C
  outdoorTemp: number; // e.g. 33.0 °C
  indoorHumidity: number; // e.g. 56 %
  mode: ACMode;
  fanSpeed: FanSpeed;
  swingVertical: boolean;
  swingHorizontal: boolean;
  eco: boolean;
  turbo: boolean;
  sleep: boolean;
  screenDisplay: boolean; // LED on physical unit
  buzzerFeedback: boolean;
  filterCleanliness: number; // percentage (e.g. 92%)
  powerUsageWatts: number; // e.g. 680 W
  energyTodayKwh: number; // e.g. 3.2 kWh
  timerMinutesRemaining: number | null; // minutes until auto power off (countdown)
  connectionType: ConnectionType;
  lastUpdated: string;
}

export interface ACSchedule {
  id: string;
  deviceId: string;
  enabled: boolean;
  time: string; // 'HH:mm', e.g. '22:30'
  action: 'power_on' | 'power_off';
  targetTemp?: number;
  mode?: ACMode;
  fanSpeed?: FanSpeed;
  eco?: boolean;
  days: number[]; // 0 = CN, 1 = T2, 2 = T3, 3 = T4, 4 = T5, 5 = T6, 6 = T7. Empty [] = 1 lần (Hôm nay/Ngày mai)
  label: string; // Tên gợi nhớ: 'Bật ngủ ngon', 'Tắt buổi sáng'
  lastExecutedDate?: string; // 'YYYY-MM-DD-HH:mm' để tránh kích hoạt 2 lần trong cùng 1 phút
}

export interface CloudCredentials {
  type: ConnectionType;
  // Midea / Comfee Cloud
  email?: string;
  password?: string;
  appType?: 'NetHome Plus' | 'MSmartHome' | 'SmartHome' | 'Midea Air';
  region?: 'global' | 'eu' | 'us' | 'cn';
  // Home Assistant
  haUrl?: string;
  haToken?: string;
  haEntityId?: string;
}

export interface PresetScene {
  id: string;
  name: string;
  nameVi: string;
  descriptionVi: string;
  icon: string;
  targetTemp: number;
  mode: ACMode;
  fanSpeed: FanSpeed;
  eco: boolean;
  turbo: boolean;
  sleep: boolean;
  screenDisplay: boolean;
}
