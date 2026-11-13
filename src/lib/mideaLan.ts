import { execFile } from 'child_process';
import path from 'path';
import { ACState } from '@/types/ac';

const BRIDGE_SCRIPT = path.join(process.cwd(), 'scripts/lan_bridge.py');
const PYTHON_PATH = process.env.PYTHON_PATH || '/home/maivankhanh/.local/share/comfee-venv/bin/python';
const DEFAULT_IP = '192.168.1.37';

export class MideaLanService {
  private ip: string = DEFAULT_IP;
  private commandQueue: Promise<unknown> = Promise.resolve();

  setIP(ip: string) {
    if (ip && ip.trim()) {
      this.ip = ip.trim();
    }
  }

  getIP(): string {
    return this.ip;
  }

  /**
   * Queries real Comfee AC over local WiFi LAN (Port 6444)
   */
  async queryRealAC(ip: string = this.ip): Promise<ACState | null> {
    return new Promise((resolve) => {
      execFile(
        /*turbopackIgnore: true*/
        PYTHON_PATH,
        [BRIDGE_SCRIPT, 'query', ip],
        { timeout: 9000 },
        (error, stdout) => {
          if (!error && stdout) {
            try {
              const data = JSON.parse(stdout.trim());
              if (data.success) {
                if (data.ip && data.ip !== this.ip) {
                  this.setIP(data.ip);
                }
                resolve(data as ACState);
                return;
              }
            } catch {
              // Parse error
            }
          }
          resolve(null);
        }
      );
    });
  }

  /**
   * Sends control command to real Comfee AC over local WiFi LAN with sequential queue
   * to prevent socket collision on AC port 6444
   */
  async sendControlCommand(updates: Partial<ACState>, ip: string = this.ip): Promise<ACState | null> {
    // Enqueue command sequentially
    const task = async (): Promise<ACState | null> => {
      return new Promise((resolve) => {
        execFile(
          /*turbopackIgnore: true*/
          PYTHON_PATH,
          [BRIDGE_SCRIPT, 'control', ip, JSON.stringify(updates)],
          { timeout: 12000 },
          (error, stdout) => {
            if (!error && stdout) {
              try {
                const data = JSON.parse(stdout.trim());
                if (data.success && data.device) {
                  if (data.device.ip && data.device.ip !== this.ip) {
                    this.setIP(data.device.ip);
                  }
                  resolve(data.device as ACState);
                  return;
                }
              } catch {
                // Fallback
              }
            }
            resolve(null);
          }
        );
      });
    };

    const promise = this.commandQueue.then(task, task);
    this.commandQueue = promise.catch(() => {});
    return promise;
  }
}

export const mideaLan = new MideaLanService();
