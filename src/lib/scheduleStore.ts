import { ACSchedule, ACState } from '@/types/ac';
import { mideaLan } from '@/lib/mideaLan';
import { deviceStore } from '@/lib/deviceStore';
import { db } from '@/lib/db';

class ServerPostgresScheduleManager {
  private isChecking: boolean = false;
  private timer: NodeJS.Timeout | null = null;

  constructor() {
    this.startBackgroundLoop();
  }

  /**
   * Helper to map PostgreSQL DB row to ACSchedule object
   */
  private mapRowToSchedule(row: any): ACSchedule {
    return {
      id: row.id,
      deviceId: row.device_id,
      enabled: row.enabled,
      time: row.time,
      action: row.action,
      targetTemp: row.target_temp ? parseFloat(row.target_temp) : undefined,
      mode: row.mode || undefined,
      fanSpeed: row.fan_speed || undefined,
      eco: row.eco,
      days: Array.isArray(row.days) ? row.days : typeof row.days === 'string' ? JSON.parse(row.days) : [],
      label: row.label,
      lastExecutedDate: row.last_executed_date || undefined,
    };
  }

  /**
   * Get all schedules from PostgreSQL database
   */
  public async getAll(): Promise<ACSchedule[]> {
    try {
      const res = await db.query(
        'SELECT * FROM ac_schedules ORDER BY time ASC, created_at ASC'
      );
      return res.rows.map(this.mapRowToSchedule);
    } catch (err) {
      console.error('Lỗi khi lấy danh sách lịch từ PostgreSQL:', err);
      return [];
    }
  }

  /**
   * Add a new schedule to PostgreSQL database
   */
  public async add(schedule: ACSchedule): Promise<ACSchedule> {
    try {
      const query = `
        INSERT INTO ac_schedules (
          id, device_id, enabled, time, action, target_temp, mode, fan_speed, eco, days, label, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CURRENT_TIMESTAMP)
        RETURNING *
      `;
      const params = [
        schedule.id,
        schedule.deviceId || 'comfee-real-150633093485098',
        schedule.enabled !== false,
        schedule.time,
        schedule.action || 'power_on',
        schedule.targetTemp || null,
        schedule.mode || 'cool',
        schedule.fanSpeed || 'auto',
        !!schedule.eco,
        JSON.stringify(schedule.days || []),
        schedule.label || 'Lịch hẹn máy lạnh',
      ];

      const res = await db.query(query, params);
      return this.mapRowToSchedule(res.rows[0]);
    } catch (err) {
      console.error('Lỗi khi thêm lịch vào PostgreSQL:', err);
      throw err;
    }
  }

  /**
   * Update schedule in PostgreSQL database
   */
  public async update(id: string, updates: Partial<ACSchedule>): Promise<ACSchedule | null> {
    try {
      const current = await this.getById(id);
      if (!current) return null;

      const merged = { ...current, ...updates };
      const query = `
        UPDATE ac_schedules SET
          time = $2,
          action = $3,
          target_temp = $4,
          mode = $5,
          fan_speed = $6,
          eco = $7,
          days = $8,
          label = $9,
          enabled = $10,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
      `;
      const params = [
        id,
        merged.time,
        merged.action,
        merged.targetTemp || null,
        merged.mode || 'cool',
        merged.fanSpeed || 'auto',
        !!merged.eco,
        JSON.stringify(merged.days || []),
        merged.label,
        merged.enabled,
      ];

      const res = await db.query(query, params);
      return res.rows.length > 0 ? this.mapRowToSchedule(res.rows[0]) : null;
    } catch (err) {
      console.error('Lỗi khi cập nhật lịch trong PostgreSQL:', err);
      throw err;
    }
  }

  /**
   * Delete schedule from PostgreSQL database
   */
  public async delete(id: string): Promise<boolean> {
    try {
      const res = await db.query('DELETE FROM ac_schedules WHERE id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    } catch (err) {
      console.error('Lỗi khi xóa lịch khỏi PostgreSQL:', err);
      return false;
    }
  }

  /**
   * Toggle enabled state in PostgreSQL database
   */
  public async toggle(id: string): Promise<ACSchedule | null> {
    try {
      const query = `
        UPDATE ac_schedules 
        SET enabled = NOT enabled, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
      `;
      const res = await db.query(query, [id]);
      return res.rows.length > 0 ? this.mapRowToSchedule(res.rows[0]) : null;
    } catch (err) {
      console.error('Lỗi khi toggle lịch trong PostgreSQL:', err);
      return null;
    }
  }

  /**
   * Get single schedule by ID
   */
  public async getById(id: string): Promise<ACSchedule | null> {
    try {
      const res = await db.query('SELECT * FROM ac_schedules WHERE id = $1', [id]);
      return res.rows.length > 0 ? this.mapRowToSchedule(res.rows[0]) : null;
    } catch (err) {
      return null;
    }
  }

  /**
   * Background runner executing every 5 seconds on the Server 24/7
   */
  private startBackgroundLoop() {
    if (this.timer) clearInterval(this.timer);

    this.timer = setInterval(() => {
      this.checkAndExecute();
    }, 5000);

    // Initial check
    this.checkAndExecute();
  }

  private async checkAndExecute() {
    if (this.isChecking) return;
    this.isChecking = true;

    try {
      const now = new Date();
      // Adjust to Vietnam Local Time (HH:mm)
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${hours}:${minutes}`;
      const currentDay = now.getDay(); // 0 = CN, 1 = T2, ..., 6 = T7
      const todayMinuteKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${currentTime}`;

      // Query active schedules from PostgreSQL
      const activeSchedules = await this.getAll();

      for (let i = 0; i < activeSchedules.length; i++) {
        const sched = activeSchedules[i];
        if (!sched.enabled) continue;

        // Check if time matches
        if (sched.time !== currentTime) continue;

        // Check if day matches (empty days array means 1-time run today)
        const isDayMatch = sched.days.length === 0 || sched.days.includes(currentDay);
        if (!isDayMatch) continue;

        // Check if already executed in this exact minute
        if (sched.lastExecutedDate === todayMinuteKey) continue;

        console.log(`\n======================================================`);
        console.log(`⏰ [POSTGRESQL SCHEDULER TRIGGERED] Lúc ${currentTime}`);
        console.log(`Lịch hẹn: [${sched.label}] - Hành động: ${sched.action}`);

        // Mark as executed in PostgreSQL immediately to prevent duplicate triggers
        await db.query(
          'UPDATE ac_schedules SET last_executed_date = $1, enabled = $2 WHERE id = $3',
          [todayMinuteKey, sched.days.length === 0 ? false : sched.enabled, sched.id]
        );

        // EXECUTE COMMAND TO COMFEE AC DIRECTLY OVER LAN
        if (sched.action === 'power_on') {
          const updates: Partial<ACState> = {
            power: true,
            targetTemp: sched.targetTemp || 26,
            mode: sched.mode || 'cool',
            fanSpeed: sched.fanSpeed || 'auto',
            eco: !!sched.eco,
          };
          console.log(`[+] Đang gửi lệnh BẬT máy lạnh Comfee:`, updates);
          const success = await mideaLan.sendControlCommand(updates);
          console.log(`[+] Kết quả gửi lệnh BẬT: ${success ? 'THÀNH CÔNG' : 'THẤT BẠI'}`);
          if (success) {
            deviceStore.update(sched.deviceId, updates);
          }
        } else {
          const updates: Partial<ACState> = {
            power: false,
          };
          console.log(`[+] Đang gửi lệnh TẮT máy lạnh Comfee:`, updates);
          const success = await mideaLan.sendControlCommand(updates);
          console.log(`[+] Kết quả gửi lệnh TẮT: ${success ? 'THÀNH CÔNG' : 'THẤT BẠI'}`);
          if (success) {
            deviceStore.update(sched.deviceId, updates);
          }
        }
        console.log(`======================================================\n`);
      }
    } catch (err) {
      console.error('Lỗi trong vòng lặp server PostgreSQL scheduler:', err);
    } finally {
      this.isChecking = false;
    }
  }
}

// Global Singleton to ensure only 1 scheduler loop runs on the server
export const scheduleStore =
  (global as any).__postgresScheduleStore ||
  ((global as any).__postgresScheduleStore = new ServerPostgresScheduleManager());
