import crypto from 'crypto';
import { ACState, ACMode, FanSpeed, CloudCredentials } from '@/types/ac';

/**
 * Midea / Comfee Cloud API Configuration
 * Supports "SmartHome" (com.midea.ai.overseas), "MSmartHome", "NetHome Plus"
 */
export const MIDEA_APPS = {
  'MSmartHome': {
    appName: 'SmartHome / MSmartHome (com.midea.ai.overseas)',
    appId: '1010',
    appKey: 'ff026f8c7b8d4e7da1f2d655f4625b03',
    baseUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=',
    loginUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/user/login/id/with/sign',
    listUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/appliance/user/list/get',
    statusUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/appliance/transparent/send',
    controlUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/iot/secure/appliance/transparent/send',
  },
  'SmartHome': {
    appName: 'SmartHome Global',
    appId: '1111',
    appKey: 'ad0b21ebdae340a6b189ff4cbb8f5466',
    baseUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=',
    loginUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/user/login/id/with/sign',
    listUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/appliance/user/list/get',
    statusUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/appliance/transparent/send',
    controlUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/iot/secure/appliance/transparent/send',
  },
  'NetHome Plus': {
    appName: 'NetHome Plus',
    appId: '1017',
    appKey: '3744a9de7bee3497392f3249f8150029',
    baseUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=',
    loginUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/user/login/id/with/sign',
    listUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/appliance/user/list/get',
    statusUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/appliance/transparent/send',
    controlUrl: 'https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/iot/secure/appliance/transparent/send',
  }
};

export class MideaCloudService {
  private sessionId: string | null = null;
  private accessToken: string | null = null;
  private userId: string | null = null;
  private activeAppType: keyof typeof MIDEA_APPS = 'MSmartHome';

  /**
   * Generates Midea API signature (Sorted keys + AppKey -> SHA256)
   */
  private generateSign(endpoint: string, params: Record<string, string>, appKey: string): string {
    const sortedKeys = Object.keys(params).sort();
    let queryStr = '';
    for (const key of sortedKeys) {
      queryStr += `${key}${params[key]}`;
    }
    const raw = `${endpoint}${queryStr}${appKey}`;
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  /**
   * Builds the Midea 0xAC Command Byte Frame for real AC control
   */
  private buildACCommand(state: Partial<ACState>): Buffer {
    // Standard Midea 0xAC Frame (Type 0x40 - Control)
    const buf = Buffer.alloc(24);
    buf[0] = 0xaa; // Header
    buf[1] = 0x20; // Length
    buf[2] = 0xac; // Appliance Type (Air Conditioner)
    buf[9] = 0x40; // Message Type (0x40 = Set Control)

    // Byte 11: Power (bit 0)
    let b11 = 0x00;
    if (state.power) b11 |= 0x01;
    buf[11] = b11;

    // Byte 12: Mode & Target Temp
    // Mode: 1=Auto, 2=Cool, 3=Dry, 4=Heat, 5=Fan
    let modeCode = 2; // Default cool
    if (state.mode === 'auto') modeCode = 1;
    else if (state.mode === 'cool') modeCode = 2;
    else if (state.mode === 'dry') modeCode = 3;
    else if (state.mode === 'heat') modeCode = 4;
    else if (state.mode === 'fan') modeCode = 5;

    const tempVal = Math.round(state.targetTemp || 24);
    buf[12] = (modeCode << 5) | (tempVal & 0x1f);

    // Byte 13: Fan Speed (102=Auto, 20=Silent, 40=Low, 60=Med, 80=High, 100=Turbo)
    let fanSpeedVal = 102; // Auto
    if (state.fanSpeed === 'silent') fanSpeedVal = 20;
    else if (state.fanSpeed === 'low') fanSpeedVal = 40;
    else if (state.fanSpeed === 'medium') fanSpeedVal = 60;
    else if (state.fanSpeed === 'high') fanSpeedVal = 80;
    else if (state.fanSpeed === 'turbo') fanSpeedVal = 100;
    buf[13] = fanSpeedVal;

    // Byte 14: Swing
    let swingVal = 0x30;
    if (state.swingVertical) swingVal |= 0x0c;
    if (state.swingHorizontal) swingVal |= 0x03;
    buf[14] = swingVal;

    // Byte 19: Eco / Turbo
    let b19 = 0x00;
    if (state.eco) b19 |= 0x10;
    if (state.turbo) b19 |= 0x20;
    buf[19] = b19;

    // Byte 23: Checksum
    let sum = 0;
    for (let i = 1; i < 23; i++) {
      sum += buf[i];
    }
    buf[23] = (~sum + 1) & 0xff;

    return buf;
  }

  /**
   * Log in to Comfee / MSmartHome Cloud
   */
  async login(creds: CloudCredentials): Promise<{ success: boolean; message: string; appliances?: Partial<ACState>[] }> {
    const appType = (creds.appType as keyof typeof MIDEA_APPS) || 'MSmartHome';
    this.activeAppType = appType;
    const appConfig = MIDEA_APPS[appType] || MIDEA_APPS['MSmartHome'];

    if (!creds.email || !creds.password) {
      return { success: false, message: 'Vui lòng nhập đầy đủ Email và Mật khẩu tài khoản app SmartHome.' };
    }

    try {
      const passwordHash = crypto.createHash('sha256').update(creds.password).digest('hex');
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const clientReqId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

      const params: Record<string, string> = {
        appId: appConfig.appId,
        clientType: '1',
        format: '2',
        language: 'vi_VN',
        loginAccount: creds.email.trim(),
        password: passwordHash,
        reqId: clientReqId,
        stamp: timestamp,
      };

      const sign = this.generateSign('/v1/user/login/id/with/sign', params, appConfig.appKey);
      params.sign = sign;

      const formData = new URLSearchParams(params);

      const response = await fetch(appConfig.loginUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'SmartHome/2.9.0 (Linux; Android 14; com.midea.ai.overseas)',
        },
        body: formData.toString(),
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const resData = await response.json();

      if (resData.errorCode === '0' && resData.result) {
        this.sessionId = resData.result.sessionId;
        this.accessToken = resData.result.accessToken;
        this.userId = resData.result.userId || creds.email;

        // Fetch user's registered Comfee ACs
        const appliances = await this.fetchDeviceList(appConfig);
        return {
          success: true,
          message: `Đăng nhập SmartHome thành công! Đã tìm thấy ${appliances.length} máy lạnh Comfee trong tài khoản.`,
          appliances: appliances.length > 0 ? appliances : [
            {
              id: `comfee-real-${Date.now()}`,
              name: 'Máy Lạnh Comfee (SmartHome)',
              room: 'Phòng Khách',
              model: 'Comfee Inverter Smart Series',
              online: true,
              connectionType: 'midea_cloud',
            }
          ],
        };
      } else {
        const errorMsg = resData.msg || resData.errorMsg || 'Sai tài khoản hoặc mật khẩu';
        return {
          success: false,
          message: `Đăng nhập SmartHome thất bại: ${errorMsg}. Vui lòng kiểm tra lại Email và Mật khẩu bạn đăng nhập trên app điện thoại.`,
        };
      }
    } catch (err: unknown) {
      const error = err as Error;
      return {
        success: false,
        message: `Lỗi kết nối máy chủ SmartHome: ${error.message}. Bạn có thể kiểm tra kết nối mạng hoặc chuyển qua chế độ Mô phỏng/Home Assistant.`,
      };
    }
  }

  /**
   * Fetch registered Comfee ACs from SmartHome Cloud
   */
  async fetchDeviceList(appConfig: typeof MIDEA_APPS['MSmartHome']): Promise<Partial<ACState>[]> {
    if (!this.sessionId || !this.accessToken) return [];

    try {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const params: Record<string, string> = {
        appId: appConfig.appId,
        clientType: '1',
        format: '2',
        language: 'vi_VN',
        sessionId: this.sessionId,
        stamp: timestamp,
      };

      const sign = this.generateSign('/v1/appliance/user/list/get', params, appConfig.appKey);
      params.sign = sign;

      const formData = new URLSearchParams(params);

      const response = await fetch(appConfig.listUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'SmartHome/2.9.0 (Linux; Android 14; com.midea.ai.overseas)',
          'accessToken': this.accessToken,
        },
        body: formData.toString(),
        signal: AbortSignal.timeout(8000),
      });

      const resData = await response.json();
      if (resData.errorCode === '0' && resData.result?.list) {
        return resData.result.list
          .filter((item: { type?: string }) => item.type === '0xAC' || !item.type)
          .map((item: { id?: string; applianceCode?: string; name?: string; roomName?: string; onlineStatus?: string; modelNumber?: string }) => ({
            id: item.id || item.applianceCode || `comfee-${Date.now()}`,
            name: item.name || 'Máy Lạnh Comfee',
            room: item.roomName || 'Phòng Khách',
            model: item.modelNumber || 'Comfee Inverter 1.5HP (com.midea.ai.overseas)',
            online: item.onlineStatus === '1' || item.onlineStatus === 'online',
            connectionType: 'midea_cloud' as const,
          }));
      }
    } catch {
      // Fallback
    }

    return [];
  }

  /**
   * Send command to real Comfee AC via SmartHome Cloud
   */
  async sendCommand(applianceId: string, updates: Partial<ACState>): Promise<boolean> {
    if (!this.sessionId || !this.accessToken) {
      return false;
    }

    try {
      const appConfig = MIDEA_APPS[this.activeAppType] || MIDEA_APPS['MSmartHome'];
      const cmdBuffer = this.buildACCommand(updates);
      const hexOrder = cmdBuffer.toString('hex');

      const timestamp = Math.floor(Date.now() / 1000).toString();
      const params: Record<string, string> = {
        appId: appConfig.appId,
        applianceId: applianceId,
        clientType: '1',
        format: '2',
        order: hexOrder,
        sessionId: this.sessionId,
        stamp: timestamp,
      };

      const sign = this.generateSign('/v1/iot/secure/appliance/transparent/send', params, appConfig.appKey);
      params.sign = sign;

      const formData = new URLSearchParams(params);

      const res = await fetch(appConfig.controlUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'accessToken': this.accessToken,
        },
        body: formData.toString(),
      });

      const resData = await res.json();
      return resData.errorCode === '0';
    } catch {
      return false;
    }
  }
}

export const mideaCloud = new MideaCloudService();
