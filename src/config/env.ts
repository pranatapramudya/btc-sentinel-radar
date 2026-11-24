import 'dotenv/config';

/**
 * Helper untuk mengambil variabel ENV dengan Crash Guard.
 * Jika variabel required tidak terisi, aplikasi akan crash seketika di detik ke-0 (Booting Crash Guard)
 * untuk mencegah bot berjalan setengah-setengah lalu error di tengah jalan.
 */
function getEnv(key: string, defaultValue?: string, required: boolean = false): string {
  const value = process.env[key] || defaultValue;
  if (required && (!value || value.trim() === '' || value.includes('your_bot_token'))) {
    throw new Error(`[CRASH GUARD] Variabel ENV wajib '${key}' belum diisi di .env! Segera lengkapi file .env Anda.`);
  }
  return value || '';
}

export const ENV = {
  // Telegram Bot Credentials (Wajib)
  TELEGRAM_BOT_TOKEN: getEnv('TELEGRAM_BOT_TOKEN', undefined, true),
  TELEGRAM_CHAT_ID: getEnv('TELEGRAM_CHAT_ID', '2079693450', true),

  // Scanner Timing & Flags
  SCAN_INTERVAL_MINUTES: parseInt(getEnv('SCAN_INTERVAL_MINUTES', '5', false), 10),
  FORCE_SCAN: process.env.FORCE_SCAN === 'true',

  // Optional Active Trade Overrides (Environment / CI / Secrets)
  ACTIVE_TRADE_ENABLED: process.env.ACTIVE_TRADE_ENABLED,
  ACTIVE_TRADE_ENTRY: process.env.ACTIVE_TRADE_ENTRY ? parseFloat(process.env.ACTIVE_TRADE_ENTRY) : undefined,
  ACTIVE_TRADE_SL: process.env.ACTIVE_TRADE_SL ? parseFloat(process.env.ACTIVE_TRADE_SL) : undefined,
  ACTIVE_TRADE_TP: process.env.ACTIVE_TRADE_TP ? parseFloat(process.env.ACTIVE_TRADE_TP) : undefined,
  ACTIVE_TRADE_LEVERAGE: process.env.ACTIVE_TRADE_LEVERAGE ? parseFloat(process.env.ACTIVE_TRADE_LEVERAGE) : undefined,
  ACTIVE_TRADE_SIZE: process.env.ACTIVE_TRADE_SIZE ? parseFloat(process.env.ACTIVE_TRADE_SIZE) : undefined,

  NODE_ENV: process.env.NODE_ENV || 'production',
};
