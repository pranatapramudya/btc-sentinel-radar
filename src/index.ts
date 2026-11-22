import 'dotenv/config';
import { getFuturesKlines, getLivePrice } from './services/binance.js';
import { evaluateMarket } from './services/analyzer.js';
import { formatTelegramMessage, sendTelegramAlert } from './services/telegram.js';

let lastSentGrade = '';

/**
 * Fungsi scan utama yang menarik data real dan melakukan penilaian Grade A-C
 */
export async function runScan() {
  console.log(`\n==================================================`);
  console.log(`[${new Date().toLocaleTimeString('id-ID')}] Memulai Scanning BTC Futures...`);

  try {
    // Tarik data resmi Binance secara paralel (Zero Dummy Data)
    const [livePrice, klines15m, klines1h, klines4h, klines1d] = await Promise.all([
      getLivePrice('BTCUSDT'),
      getFuturesKlines('BTCUSDT', '15m', 100),
      getFuturesKlines('BTCUSDT', '1h', 100),
      getFuturesKlines('BTCUSDT', '4h', 100),
      getFuturesKlines('BTCUSDT', '1d', 100)
    ]);

    // Jalankan mesin analisa 5 faktor konfirmasi
    const analysis = evaluateMarket({
      klines15m,
      klines1h,
      klines4h,
      klines1d,
      currentPrice: livePrice
    });

    console.log(`💰 Harga BTC Saat Ini : $${analysis.currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
    console.log(`📊 Skor Konfirmasi   : ${analysis.score}/5 (${analysis.grade})`);
    console.log(`📌 Keputusan          : ${analysis.verdict}`);
    console.log(`📉 RSI 15M: ${analysis.rsi15m} | 4H: ${analysis.rsi4h} | 1D: ${analysis.rsi1d}`);
    console.log(`🔍 Faktor Konfirmasi:`);
    for (const d of analysis.details) {
      console.log(`   ${d}`);
    }

    if (analysis.suggestedPlan) {
      console.log(`📋 Plan: ${analysis.suggestedPlan.action} | Entry: ${analysis.suggestedPlan.entryZone} | SL: ${analysis.suggestedPlan.stopLoss} | R:R: ${analysis.suggestedPlan.riskReward}`);
    }

    // Format pesan
    const message = formatTelegramMessage(analysis);

    // Filter kirim: Kirim ke Telegram HANYA JIKA Grade A atau Grade B (atau saat status berubah / mode --once)
    const stateKey = `${analysis.grade}-${analysis.verdict}`;
    const isImportant = analysis.grade === 'GRADE A' || analysis.grade === 'GRADE B';

    if (isImportant || process.argv.includes('--once')) {
      if (stateKey !== lastSentGrade || process.argv.includes('--once')) {
        await sendTelegramAlert(message);
        lastSentGrade = stateKey;
      } else {
        console.log(`ℹ️ Status sama dengan scan sebelumnya (${analysis.grade}), lewati spam Telegram.`);
      }
    } else {
      console.log(`ℹ️ Status saat ini ${analysis.grade} (Pasar nanggung/tidak layak entri). Alert ditahan agar tidak spam.`);
    }

    return analysis;
  } catch (error: any) {
    console.error(`❌ Gagal menjalankan scan:`, error.message);
  }
}

// Eksekusi
const isOnce = process.argv.includes('--once');
const intervalMinutes = parseInt(process.env.SCAN_INTERVAL_MINUTES || '5', 10);

if (isOnce) {
  // Mode run-once (cocok untuk GitHub Actions Cron atau tes sekali jalan)
  await runScan();
} else {
  // Mode continuous daemon lokal
  console.log(`🚀 BTC Sentinel Radar Aktif! Scanning berjalan tiap ${intervalMinutes} menit...`);
  await runScan();
  setInterval(runScan, intervalMinutes * 60 * 1000);
}
