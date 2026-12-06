import { Pool } from 'pg';
import { hashEmail, encryptText, hashPassword } from './crypto';

const pool = new Pool({
  host: process.env.PGHOST || '127.0.0.1',
  port: parseInt(process.env.PGPORT || '5432'),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || undefined,
  database: process.env.PGDATABASE || 'home_assistant',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

let isInitialized = false;

/**
 * Initializes database and ensures tables & master admin exist
 */
export async function initDb() {
  if (isInitialized) return;
  try {
    const client = await pool.connect();
    try {
      // 1. Ensure ac_schedules SQL Table exists
      await client.query(`
        CREATE TABLE IF NOT EXISTS ac_schedules (
          id VARCHAR(64) PRIMARY KEY,
          device_id VARCHAR(64) NOT NULL DEFAULT 'comfee-real-150633093485098',
          enabled BOOLEAN NOT NULL DEFAULT TRUE,
          time VARCHAR(10) NOT NULL,
          action VARCHAR(20) NOT NULL DEFAULT 'power_on',
          target_temp NUMERIC(4, 1) DEFAULT 26.0,
          mode VARCHAR(20) DEFAULT 'cool',
          fan_speed VARCHAR(20) DEFAULT 'auto',
          eco BOOLEAN DEFAULT TRUE,
          days JSONB DEFAULT '[0, 1, 2, 3, 4, 5, 6]'::jsonb,
          label VARCHAR(255) NOT NULL DEFAULT 'Lịch hẹn máy lạnh',
          last_executed_date VARCHAR(32),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // 2. Check if admin user exists
      const res = await client.query('SELECT id FROM users LIMIT 1');
      if (res.rows.length === 0) {
        const defaultEmail = 'jerrykhanh707@gmail.com';
        const defaultPassword = 'kevqeg-bakTeq-4mubwi$&!#';

        const emailHash = hashEmail(defaultEmail);
        const encryptedEmail = encryptText(defaultEmail);
        const passwordHash = await hashPassword(defaultPassword);

        await client.query(
          `INSERT INTO users (email_hash, encrypted_email, password_hash, full_name, role)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (email_hash) DO NOTHING`,
          [emailHash, encryptedEmail, passwordHash, 'Mai Văn Khánh', 'admin']
        );
        console.log('[DB] Master Admin account created with encrypted credentials.');
      }
    } finally {
      client.release();
    }
    isInitialized = true;
  } catch (err) {
    console.error('[DB] Database initialization error:', err);
  }
}

// Auto-run initialization
initDb().catch(() => {});

export const db = {
  query: (text: string, params?: (string | number | boolean | null | undefined | object)[]) => pool.query(text, params),
  pool,
};
