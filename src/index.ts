import { ENV } from './config/env.js';
import { runScan } from './handlers/scanner.js';

export { runScan };

/**
 * Entrypoint Utama Pabrik Robot BTC Sentinel Radar:
 * 1. Booting Crash Guard (ENV divalidasi otomatis saat import config/env.js).
 * 2. Mode --once: Cocok untuk GitHub Actions Cron (eksekusi sekali jalan).
 * 3. Mode Daemon: Berjalan terus-menerus dengan Watchdog Error Isolation.
 */
async function bootstrap() {
  const isOnce = process.argv.includes('--once');
  const isForce = process.argv.includes('--force') || ENV.FORCE_SCAN;
  const intervalMinutes = ENV.SCAN_INTERVAL_MINUTES;

  if (isOnce) {
    await runScan(isForce);
  } else {
    console.log(`🚀 BTC Sentinel Radar Aktif! Scanning berjalan tiap ${intervalMinutes} menit...`);
    await runScan(isForce);

    // Watchdog Polling Loop dengan Error Isolation
    setInterval(async () => {
      try {
        await runScan(isForce);
      } catch (err: any) {
        console.error(`🛡️ [WATCHDOG CATCH]: Iterasi scan mengalami kendala: ${err.message}. Loop tetap lanjut.`);
      }
    }, intervalMinutes * 60 * 1000);
  }
}

bootstrap().catch((err: any) => {
  console.error(`💥 [FATAL CRASH]: Terjadi kegagalan fatal pada booting:`, err.message);
  process.exit(1);
});
