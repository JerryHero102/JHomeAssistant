import { ACState, ACMode, FanSpeed } from '@/types/ac';

export class HomeAssistantClient {
  private baseUrl: string = '';
  private token: string = '';

  configure(url: string, token: string) {
    this.baseUrl = url.replace(/\/+$/, '');
    this.token = token.trim();
  }

  async testConnection(): Promise<{ success: boolean; message: string; version?: string }> {
    if (!this.baseUrl || !this.token) {
      return { success: false, message: 'Vui lòng cung cấp URL và Long-Lived Token của Home Assistant.' };
    }

    try {
      const res = await fetch(`${this.baseUrl}/api/config`, {
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        return { success: false, message: `Lỗi xác thực Home Assistant: HTTP ${res.status}` };
      }

      const data = await res.json();
      return {
        success: true,
        message: `Kết nối thành công tới Home Assistant (v${data.version || 'unknown'})!`,
        version: data.version,
      };
    } catch (err: unknown) {
      const error = err as Error;
      return {
        success: false,
        message: `Không thể kết nối tới Home Assistant: ${error.message}`,
      };
    }
  }

  async getClimateState(entityId: string): Promise<Partial<ACState> | null> {
    if (!this.baseUrl || !this.token) return null;

    try {
      const res = await fetch(`${this.baseUrl}/api/states/${entityId}`, {
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!res.ok) return null;
      const data = await res.json();
      const attrs = data.attributes || {};

      let mode: ACMode = 'cool';
      if (['cool', 'heat', 'dry', 'fan_only', 'auto'].includes(data.state)) {
        mode = data.state === 'fan_only' ? 'fan' : (data.state as ACMode);
      }

      let fanSpeed: FanSpeed = 'auto';
      if (attrs.fan_mode) {
        const fm = attrs.fan_mode.toLowerCase();
        if (fm.includes('silent') || fm.includes('quiet')) fanSpeed = 'silent';
        else if (fm.includes('low')) fanSpeed = 'low';
        else if (fm.includes('med')) fanSpeed = 'medium';
        else if (fm.includes('high')) fanSpeed = 'high';
        else if (fm.includes('turbo') || fm.includes('boost')) fanSpeed = 'turbo';
      }

      return {
        id: entityId,
        name: attrs.friendly_name || 'Máy Lạnh Comfee',
        power: data.state !== 'off',
        mode: mode,
        targetTemp: attrs.temperature || 24,
        indoorTemp: attrs.current_temperature || 26,
        fanSpeed: fanSpeed,
        swingVertical: attrs.swing_mode === 'vertical' || attrs.swing_mode === 'both',
        swingHorizontal: attrs.swing_mode === 'horizontal' || attrs.swing_mode === 'both',
        eco: !!attrs.preset_mode && attrs.preset_mode.toLowerCase().includes('eco'),
        turbo: !!attrs.preset_mode && (attrs.preset_mode.toLowerCase().includes('boost') || attrs.preset_mode.toLowerCase().includes('turbo')),
        online: data.state !== 'unavailable',
        connectionType: 'home_assistant',
        lastUpdated: new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  async setHVACMode(entityId: string, hvacMode: string): Promise<boolean> {
    return this.callService('climate', 'set_hvac_mode', {
      entity_id: entityId,
      hvac_mode: hvacMode,
    });
  }

  async setTemperature(entityId: string, temperature: number): Promise<boolean> {
    return this.callService('climate', 'set_temperature', {
      entity_id: entityId,
      temperature: temperature,
    });
  }

  async setFanMode(entityId: string, fanMode: string): Promise<boolean> {
    return this.callService('climate', 'set_fan_mode', {
      entity_id: entityId,
      fan_mode: fanMode,
    });
  }

  private async callService(domain: string, service: string, serviceData: Record<string, unknown>): Promise<boolean> {
    if (!this.baseUrl || !this.token) return false;

    try {
      const res = await fetch(`${this.baseUrl}/api/services/${domain}/${service}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(serviceData),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}

export const haClient = new HomeAssistantClient();
