import { MarketAnalysis } from '../types/index.js';

/** Escape karakter khusus HTML agar tidak merusak Telegram parse_mode: HTML */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Format laporan analisa teknikal ke bentuk teks Telegram HTML yang profesional & rapi
 */
export function formatTelegramMessage(analysis: MarketAnalysis): string {
  const gradeEmoji = analysis.grade === 'GRADE A' ? '🟢 <b>[GRADE A - TINGKAT TINGGI]</b>' :
                     analysis.grade === 'GRADE B' ? '🟡 <b>[GRADE B - MENENGAH]</b>' :
                     '🔴 <b>[GRADE C - TIDAK LAYAK]</b>';

  const verdictEmoji = analysis.verdict.includes('LAYAK') ? '🔥' :
                       analysis.verdict.includes('WAIT') ? '⏳' : '⛔';

  let msg = `🚨 <b>BTC FUTURES INTELLIGENCE RADAR</b> 🚨\n`;
  msg += `<i>Data Resmi Binance Futures Real-Time (Zero Dummy)</i>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n`;

  // KARTU STATUS POSISI BITGET LU (OTOMATIS MENDETEKSI JIKA CLOSED TP / SL)
  if (analysis.activeTrade) {
    const t = analysis.activeTrade;

    const realizedTpPercent = (((t.takeProfitPrice - t.entryPrice) / t.entryPrice) * 100 * t.leverage).toFixed(2);
    const realizedSlProfit = ((t.stopLossPrice - t.entryPrice) * t.sizeBtc).toFixed(4);

    if (t.status === 'TP_HIT') {
      msg += `🎉🏆 <b>TARGET UTAMA TP $${t.takeProfitPrice.toLocaleString()} TERCAPAI!</b>\n`;
      msg += `• Status: <b>CLOSED PROFIT (+${realizedTpPercent}% CUAN MAKSIMAL)!</b> 💸\n`;
      msg += `• Posisi otomatis ditutup oleh Bitget di pucuk target.\n`;
      msg += `• <i>Langkah user: Cek saldo USDT di Bitget & nonaktifkan/update config/active_trade.json</i>\n`;
      msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    } else if (t.status === 'SL_HIT') {
      msg += `🛡️ <b>SL BEP+ $${t.stopLossPrice.toLocaleString()} TERPICU (SAFE EXIT)!</b>\n`;
      msg += `• Status: <b>CLOSED DI TITIK UNTUNG BEP+</b>\n`;
      msg += `• Modal utuh 100% + cuan minimum terjamin (+$${t.guaranteedMinProfitUsdt} USDT).\n`;
      msg += `• <i>Langkah user: Posisi auto-close aman di Bitget. Siap berburu setup Grade A berikutnya!</i>\n`;
      msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    } else {
      const pnlSign = t.floatingPoints >= 0 ? '+' : '';
      const pnlEmoji = t.floatingPoints >= 0 ? '🟢' : '🔴';
      const riskFreeBadge = t.isRiskFree ? `🛡️ <b>BEP+ KEBAL RUGI (Min +$${t.guaranteedMinProfitUsdt} USDT)</b>` : '⚠️ SL Masih di Bawah Entri';

      msg += `💼 <b>POSISI AKTIF BITGET LU:</b>\n`;
      msg += `• Kontrak: <b>${t.pair} (${t.action} ${t.leverage}x Isolated)</b>\n`;
      msg += `• Status: 🔄 <b>SEDANG BERJALAN (ACTIVE${t.entries && t.entries.length > 1 ? ' - 2 ENTRI' : ''})</b>\n`;
      msg += `• Total Posisi: <code>${t.sizeBtc} BTC</code> | Avg Entri: <code>$${t.entryPrice.toLocaleString()}</code>\n`;
      if (t.entries && t.entries.length > 0) {
        t.entries.forEach((e) => {
          msg += `   └─ <b>${escapeHtml(e.name)}:</b> <code>$${e.price.toLocaleString()}</code> (${e.sizeBtc} BTC) | SL: <code>$${e.sl.toLocaleString()}</code>\n`;
        });
      }
      msg += `• Harga Sekarang: <code>$${analysis.currentPrice.toLocaleString('en-US', { minimumFractionDigits: 1 })}</code>\n`;
      msg += `• Floating PnL: ${pnlEmoji} <b>${pnlSign}$${t.floatingPoints.toLocaleString()} Poin (${pnlSign}${t.floatingPercent}% / ${pnlSign}${t.floatingUsdt} USDT)</b>\n`;
      msg += `• Stop Loss (SL): <code>$${t.stopLossPrice.toLocaleString()}</code> (${riskFreeBadge})\n`;
      const targetTpPercent = (((t.takeProfitPrice - t.entryPrice) / t.entryPrice) * 100 * t.leverage).toFixed(2);
      msg += `• Target TP: <code>$${t.takeProfitPrice.toLocaleString()}</code> (Sisa $${t.distanceToTp.toLocaleString()} lagi menuju +${targetTpPercent}%)\n`;
      msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    }
  }

  // BLOK ANCAMAN PASAR / DUMP DETECTED DENGAN DATA FAKTA & REKOMENDASI HODL VS CLOSE
  if (analysis.threatWarning) {
    const tw = analysis.threatWarning;
    const border = tw.severity === 'DANGER' ? '🚨🚨🚨' : '⚠️⚠️⚠️';
    msg += `${border} <b>${tw.title}</b> ${border}\n`;
    for (const r of tw.reasons) {
      msg += `• ${r}\n`;
    }
    msg += `\n<b>📊 PILIHAN KEPUTUSAN BERBASIS DATA FAKTA:</b>\n`;
    msg += `• ${tw.recommendations.hodlReason}\n\n`;
    msg += `• ${tw.recommendations.secureProfitReason}\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
  }

  msg += `💰 <b>Harga BTC:</b> <code>$${analysis.currentPrice.toLocaleString('en-US', { minimumFractionDigits: 1 })}</code>\n`;
  msg += `⏰ <b>Waktu:</b> ${analysis.timestamp} WIB\n`;
  msg += `📊 <b>Status Skor Pasar:</b> ${analysis.score}/5 (${gradeEmoji})\n`;
  msg += `📌 <b>Keputusan Radar:</b> ${verdictEmoji} <b>${analysis.verdict}</b>\n\n`;

  msg += `<b>🔍 Checklist Faktor Konfirmasi:</b>\n`;
  for (const d of analysis.details) {
    msg += `• ${escapeHtml(d)}\n`;
  }

  msg += `\n<b>📈 Data Indikator Utama:</b>\n`;
  msg += `• RSI 15M: <code>${analysis.rsi15m}</code>\n`;
  msg += `• RSI 4H:  <code>${analysis.rsi4h}</code>\n`;
  msg += `• RSI 1D:  <code>${analysis.rsi1d}</code>\n`;

  if (analysis.unmitigatedFVGs.length > 0) {
    msg += `\n<b>🧲 Celah FVG Magnet Terdekat:</b>\n`;
    for (const f of analysis.unmitigatedFVGs.slice(0, 2)) {
      msg += `• ${escapeHtml(f.type)} FVG (${escapeHtml(f.timeframe)}): <code>$${f.bottom.toLocaleString()} - $${f.top.toLocaleString()}</code>\n`;
    }
  }

  if (analysis.suggestedPlan) {
    msg += `\n<b>📋 SETUP TRADING & RISK MANAGEMENT (R:R):</b>\n`;
    msg += `• Bias Aksi: <b>${escapeHtml(analysis.suggestedPlan.action)}</b>\n`;
    msg += `• Zona Entri: <code>${escapeHtml(analysis.suggestedPlan.entryZone)}</code>\n`;
    msg += `• <b>Stop Loss (SL):</b> <code>${escapeHtml(analysis.suggestedPlan.stopLoss)}</code> 🛡️\n`;
    msg += `• <b>Target TP 1:</b> <code>${escapeHtml(analysis.suggestedPlan.takeProfit1)}</code>\n`;
    msg += `• <b>Target TP 2:</b> <code>${escapeHtml(analysis.suggestedPlan.takeProfit2)}</code>\n`;
    msg += `• <b>Rasio Risk:Reward:</b> 🎯 <b>${escapeHtml(analysis.suggestedPlan.riskReward)}</b>\n`;
  }

  msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `<i>🛡️ Disiplin nomor satu. Jangan pernah trading tanpa Stop Loss!</i>`;

  return msg;
}

/**
 * Mengirim pesan ke Telegram menggunakan REST API native
 */
export async function sendTelegramAlert(message: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || token.trim() === '' || token.includes('your_bot_token')) {
    console.log('\n⚠️ [TELEGRAM NOTICE]: TELEGRAM_BOT_TOKEN belum diisi di .env. Pesan dicetak ke console terminal saja.');
    return false;
  }

  if (!chatId) {
    console.error('❌ TELEGRAM_CHAT_ID belum diset di .env');
    return false;
  }

  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });

    const data = await res.json() as any;
    if (!data.ok) {
      console.error('❌ Gagal kirim Telegram:', data.description);
      return false;
    }

    console.log('✅ Berhasil mengirim sinyal alert ke Telegram!');
    return true;
  } catch (error: any) {
    console.error('❌ Error koneksi Telegram:', error.message);
    return false;
  }
}
