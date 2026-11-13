import { execFile } from 'child_process';
import path from 'path';

export interface EspState {
  online: boolean;
  led: boolean;
  blink: boolean;
  chip: string;
  uptime: number;
  port: string;
  transport?: 'usb_serial' | 'wifi_lan';
  ip?: string;
  ssid?: string;
  rssi?: number;
  message?: string;
  success?: boolean;
  oled?: boolean;
  screen_text?: string;
  relay?: boolean;
  relay1?: boolean;
  relay2?: boolean;
  auto_fan?: boolean;
  temp_on?: number;
  temp_off?: number;
  temp?: number;
  humidity?: number;
}

const BRIDGE_SCRIPT = path.join(process.cwd(), 'scripts/esp_bridge.py');
const PYTHON_PATH = process.env.PYTHON_PATH || '/home/maivankhanh/.platformio/penv/bin/python';

const ESP_WIFI_IP = '192.168.1.46';
const ESP_MDNS = 'http://esp32-hub.local';
const API_SECRET_KEY = 'jerry-hub-secure-2026';

class EspService {
  private queue: Promise<unknown> = Promise.resolve();
  private cachedIp: string = ESP_WIFI_IP;

  /**
   * Execute command via Wi-Fi REST API (Port 80)
   */
  private async executeViaWifi(cmd: string): Promise<EspState | null> {
    const urlsToTry = [
      `http://${this.cachedIp}`,
    ];
    if (this.cachedIp !== ESP_WIFI_IP) {
      urlsToTry.push(`http://${ESP_WIFI_IP}`);
    }

    for (const baseUrl of urlsToTry) {
      try {
        let endpoint = `${baseUrl}/api/status`;
        if (cmd === 'ON' || cmd === 'OFF' || cmd === 'TOGGLE') {
          endpoint = `${baseUrl}/api/led?action=${cmd}`;
        } else if (cmd === 'BLINK') {
          endpoint = `${baseUrl}/api/blink`;
        } else if (cmd.startsWith('RELAY1_') || cmd.startsWith('RELAY2_')) {
          endpoint = `${baseUrl}/api/relay?action=${cmd}`;
        } else if (cmd === 'RELAY_ON' || cmd === 'RELAY_OFF' || cmd === 'RELAY_TOGGLE') {
          const act = cmd.replace('RELAY_', '');
          endpoint = `${baseUrl}/api/relay?action=${act}`;
        } else if (cmd === 'AUTO_ON' || cmd === 'AUTO_OFF' || cmd === 'AUTO_TOGGLE') {
          endpoint = `${baseUrl}/api/relay?action=${cmd}`;
        } else if (cmd.startsWith('SCREEN:')) {
          const text = encodeURIComponent(cmd.substring(7));
          endpoint = `${baseUrl}/api/screen?text=${text}`;
        }

        const res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            'X-ESP-KEY': API_SECRET_KEY,
          },
          signal: AbortSignal.timeout(1200),
        });

        if (res.ok) {
          const json = await res.json();
          if (json.ip && json.ip !== 'disconnected') {
            this.cachedIp = json.ip;
          }
          return {
            online: true,
            led: !!json.led,
            blink: !!json.blink,
            chip: json.chip || 'ESP32-C3',
            uptime: json.uptime || 0,
            port: `Wi-Fi (${json.ip || this.cachedIp})`,
            transport: 'wifi_lan',
            ip: json.ip || this.cachedIp,
            ssid: json.ssid || 'Jerry / MAI VAN KHANH',
            rssi: json.rssi || 0,
            oled: !!json.oled,
            screen_text: json.screen_text || '',
            relay: !!json.relay,
            relay1: !!json.relay1,
            relay2: !!json.relay2,
            auto_fan: typeof json.auto_fan === 'boolean' ? json.auto_fan : false,
            temp_on: typeof json.temp_on === 'number' ? json.temp_on : 30.0,
            temp_off: typeof json.temp_off === 'number' ? json.temp_off : 29.0,
            temp: typeof json.temp === 'number' ? json.temp : undefined,
            humidity: typeof json.humidity === 'number' ? json.humidity : undefined,
            success: true,
          };
        }
      } catch {
        // Try next URL
      }
    }
    return null;
  }

  /**
   * Execute command via USB Serial (/dev/ttyACM0)
   */
  private async executeViaSerial(cmd: string): Promise<EspState | null> {
    return new Promise((resolve) => {
      execFile(/*turbopackIgnore: true*/ PYTHON_PATH, [BRIDGE_SCRIPT, cmd], { timeout: 2500 }, (error, stdout) => {
        if (!error && stdout) {
          try {
            const data = JSON.parse(stdout.trim());
            if (data.success && data.online !== false) {
              resolve({
                online: true,
                led: !!data.led,
                blink: !!data.blink,
                chip: data.chip || 'ESP32-C3',
                uptime: data.uptime || 0,
                port: data.port || '/dev/ttyACM0',
                transport: 'usb_serial',
                ip: data.ip,
                ssid: data.ssid,
                rssi: data.rssi,
                oled: !!data.oled,
                screen_text: data.screen_text || '',
                relay: !!data.relay,
                relay1: !!data.relay1,
                relay2: !!data.relay2,
                auto_fan: typeof data.auto_fan === 'boolean' ? data.auto_fan : false,
                temp_on: typeof data.temp_on === 'number' ? data.temp_on : 30.0,
                temp_off: typeof data.temp_off === 'number' ? data.temp_off : 29.0,
                temp: typeof data.temp === 'number' ? data.temp : undefined,
                humidity: typeof data.humidity === 'number' ? data.humidity : undefined,
                success: true,
              });
              return;
            }
          } catch {
            // Parse error
          }
        }
        resolve(null);
      });
    });
  }

  /**
   * Main executor with auto-switching (Serial <-> Wi-Fi)
   */
  async executeCommand(cmd: string): Promise<EspState> {
    const isAction = cmd !== 'STATUS';

    const task = async (): Promise<EspState> => {
      // 1. Thử qua Wi-Fi trước (đáp ứng ngay lập tức trong vài mili-giây)
      const wifiResult = await this.executeViaWifi(cmd);
      if (wifiResult && wifiResult.online) {
        return wifiResult;
      }

      // 2. Nếu Wi-Fi chưa phản hồi, thử qua cáp USB Serial
      const serialResult = await this.executeViaSerial(cmd);
      if (serialResult && serialResult.online) {
        return serialResult;
      }

      // 3. Ngoại tuyến
      return {
        online: false,
        led: false,
        blink: false,
        chip: 'ESP32-C3',
        uptime: 0,
        port: 'Không kết nối',
        transport: 'wifi_lan',
        message: 'Không tìm thấy ESP32 qua Wi-Fi hoặc USB',
        success: false,
      };
    };

    // Lệnh tương tác người dùng (Bấm nút) được ưu tiên chạy ngay lập tức, không chờ hàng đợi polling
    if (isAction) {
      return task();
    }

    const promise = this.queue.then(task, task);
    this.queue = promise.catch(() => {});
    return promise;
  }
}

export const espService = new EspService();
