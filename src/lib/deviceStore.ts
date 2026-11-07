import { ACState, PresetScene } from '@/types/ac';

export const INITIAL_DEVICES: ACState[] = [
  {
    id: 'comfee-real-150633093485098',
    name: 'Máy Lạnh Comfee (Phòng Khách)',
    room: 'Phòng Khách',
    model: 'Comfee Inverter (39C337AA0000)',
    online: true,
    power: false,
    targetTemp: 28,
    indoorTemp: 28.5,
    outdoorTemp: 35.0,
    indoorHumidity: 56,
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
    powerUsageWatts: 620,
    energyTodayKwh: 2.6,
    timerMinutesRemaining: null,
    connectionType: 'midea_cloud',
    lastUpdated: new Date().toISOString(),
  }
];

export const PRESET_SCENES: PresetScene[] = [
  {
    id: 'good-night',
    name: 'Good Night',
    nameVi: 'Ngủ Ngon',
    descriptionVi: '26°C • Quạt Êm • Tắt Đèn LED • Chế độ Ngủ',
    icon: 'Moon',
    targetTemp: 26,
    mode: 'cool',
    fanSpeed: 'silent',
    eco: true,
    turbo: false,
    sleep: true,
    screenDisplay: false,
  },
  {
    id: 'turbo-chill',
    name: 'Fast Chill',
    nameVi: 'Làm Lạnh Nhanh',
    descriptionVi: '18°C • Quạt Cực Đại • Turbo Boost',
    icon: 'Zap',
    targetTemp: 18,
    mode: 'cool',
    fanSpeed: 'turbo',
    eco: false,
    turbo: true,
    sleep: false,
    screenDisplay: true,
  },
  {
    id: 'eco-save',
    name: 'Eco Green',
    nameVi: 'Tiết Kiệm Điện',
    descriptionVi: '26°C • Eco Mode • Tiêu thụ điện tối thiểu',
    icon: 'Leaf',
    targetTemp: 26,
    mode: 'cool',
    fanSpeed: 'low',
    eco: true,
    turbo: false,
    sleep: false,
    screenDisplay: true,
  },
  {
    id: 'work-focus',
    name: 'Work Focus',
    nameVi: 'Tập Trung',
    descriptionVi: '24°C • Quạt Vừa • Đảo gió 4 hướng',
    icon: 'Laptop',
    targetTemp: 24,
    mode: 'cool',
    fanSpeed: 'medium',
    eco: false,
    turbo: false,
    sleep: false,
    screenDisplay: true,
  },
];

class DeviceStore {
  private devices: Map<string, ACState> = new Map();

  constructor() {
    this.reset();
  }

  reset() {
    this.devices.clear();
    for (const d of INITIAL_DEVICES) {
      this.devices.set(d.id, { ...d });
    }
  }

  getAll(): ACState[] {
    return Array.from(this.devices.values());
  }

  get(id: string): ACState | undefined {
    return this.devices.get(id);
  }

  update(id: string, updates: Partial<ACState>): ACState | null {
    const current = this.devices.get(id);
    if (!current) return null;

    const updated: ACState = {
      ...current,
      ...updates,
      lastUpdated: new Date().toISOString(),
    };

    this.devices.set(id, updated);
    return updated;
  }

  add(device: ACState): ACState {
    this.devices.set(device.id, device);
    return device;
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __deviceStore: DeviceStore | undefined;
}

export const deviceStore = global.__deviceStore || (global.__deviceStore = new DeviceStore());
