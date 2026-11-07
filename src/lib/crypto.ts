import crypto from 'crypto';
import bcrypt from 'bcryptjs';

// 32-byte master encryption key (derived or default secure key)
const ENCRYPTION_SECRET = process.env.ENCRYPTION_SECRET || '5f8e3d2a9b1c7e4f0a2d4c6e8b0a2c4e6f8a0b2d4e6f8a0b2d4e6f8a0b2d4e6f';
const EMAIL_PEPPER = process.env.EMAIL_PEPPER || 'smart_home_comfee_secure_pepper_2026';
const ALGORITHM = 'aes-256-gcm';

/**
 * Deterministic hash for blind indexing (Allows searching by email without storing raw email)
 */
export function hashEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  return crypto.createHmac('sha256', EMAIL_PEPPER).update(normalized).digest('hex');
}

/**
 * AES-256-GCM Reversible Encryption with Random IV & Authentication Tag
 */
export function encryptText(plainText: string): string {
  const iv = crypto.randomBytes(12);
  const key = Buffer.from(ENCRYPTION_SECRET.padEnd(64, '0').slice(0, 64), 'hex');
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  // Format: iv:authTag:encrypted
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * AES-256-GCM Decryption with Authentication Tag Verification
 */
export function decryptText(cipherPayload: string): string {
  try {
    const parts = cipherPayload.split(':');
    if (parts.length !== 3) return '';

    const [ivHex, authTagHex, encryptedHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const key = Buffer.from(ENCRYPTION_SECRET.padEnd(64, '0').slice(0, 64), 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    return '';
  }
}

/**
 * Bcrypt Salted Password Hashing (12 Rounds)
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
}

/**
 * Bcrypt Password Verification
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
