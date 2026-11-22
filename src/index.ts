import 'dotenv/config';
import { getFuturesKlines, getLivePrice } from './services/binance.js';
import { evaluateMarket } from './services/analyzer.js';
import { formatTelegramMessage, sendTelegramAlert } from './services/telegram.js';
import { loadRadarState, saveRadarState, shouldSendAlert } from './services/state.js';

/**
 * Fungsi scan utama yang menarik data real dan melakukan penilaian Grade A-C
 */
export async function runScan() {
  console.log(`\n==================================================`);
  console.log(`[${new Date().toLocaleTimeString('id-ID')}] Memulai Scanning BTC Futures...`);

  try {
    // Tarik data resmi Binance secara paralel (Zero Dummy Data, 200 bars untuk HTF convergence)
    const [livePrice, klines15m, klines1h, klines4h, klines1d] = await Promise.all([
      getLivePrice('BTCUSDT'),
      getFuturesKlines('BTCUSDT', '15m', 100),
      getFuturesKlines('BTCUSDT', '1h', 100),
      getFuturesKlines('BTCUSDT', '4h', 200),
      getFuturesKlines('BTCUSDT', '1d', 200)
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

    // Filter Anti-Spam Cerdas: Memastikan Telegram TIDAK DISPAM setiap 15 menit
    // Alert hanya terkirim jika: Ada perubahan trade, ancaman dump/MSS baru, milestone PnL, atau heartbeat 4 jam.
    // Force hanya aktif jika ada flag --force atau env FORCE_SCAN=true (misal saat manual click "Run workflow" di GitHub)
    const state = loadRadarState();
    const isForce = process.argv.includes('--force') || process.env.FORCE_SCAN === 'true';
    const { send, reason } = shouldSendAlert(analysis, state, isForce);

    if (send) {
      console.log(`📢 Mengirim alert ke Telegram (Trigger: ${reason})...`);
      const success = await sendTelegramAlert(message);
      if (success) {
        state.lastAlertTime = Date.now();
        state.lastPrice = analysis.currentPrice;
        state.lastGrade = analysis.grade;
        state.lastVerdict = analysis.verdict;
        state.lastTradeStatus = analysis.activeTrade ? analysis.activeTrade.status : 'NONE';
        state.lastThreatSeverity = analysis.threatWarning ? analysis.threatWarning.severity : null;
        state.lastReportedPnlPercent = analysis.activeTrade ? analysis.activeTrade.floatingPercent : 0;
        state.lastReason = reason;
        saveRadarState(state);
      }
    } else {
      console.log(`🛡️ [ANTI-SPAM AKTIF]: Alert ditahan (${reason}). Pasar normal tanpa ancaman, menghindari spam.`);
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
