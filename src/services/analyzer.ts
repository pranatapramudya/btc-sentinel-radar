import fs from 'fs';
import path from 'path';
import { Kline, FVG, SweepSignal, MarketAnalysis, ActiveTradeStatus, ThreatWarning } from '../types/index.js';

export function calculateRSI(closes: number[], period: number = 14): number {
  if (closes.length < period + 1) return 50;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) {
      avgGain = (avgGain * (period - 1) + diff) / period;
      avgLoss = (avgLoss * (period - 1)) / period;
    } else {
      avgGain = (avgGain * (period - 1)) / period;
      avgLoss = (avgLoss * (period - 1) + Math.abs(diff)) / period;
    }
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Number((100 - (100 / (1 + rs))).toFixed(2));
}

export function detectFVGs(klines: Kline[], timeframe: string): FVG[] {
  const fvgs: FVG[] = [];

  for (let i = 2; i < klines.length; i++) {
    const candle1 = klines[i - 2];
    const candle2 = klines[i - 1];
    const candle3 = klines[i];

    if (candle1.high < candle3.low) {
      const top = candle3.low;
      const bottom = candle1.high;
      const ceMidpoint = (top + bottom) / 2; // Consequent Encroachment (50% level)

      let mitigated = false;
      for (let j = i + 1; j < klines.length; j++) {
        if (klines[j].low <= ceMidpoint) {
          mitigated = true;
          break;
        }
      }

      if (!mitigated) {
        fvgs.push({
          type: 'BULLISH',
          timeframe,
          top: Number(top.toFixed(2)),
          bottom: Number(bottom.toFixed(2)),
          candleTime: candle2.openTime,
          mitigated: false
        });
      }
    }

    if (candle1.low > candle3.high) {
      const top = candle1.low;
      const bottom = candle3.high;
      const ceMidpoint = (top + bottom) / 2; // Consequent Encroachment (50% level)

      let mitigated = false;
      for (let j = i + 1; j < klines.length; j++) {
        if (klines[j].high >= ceMidpoint) {
          mitigated = true;
          break;
        }
      }

      if (!mitigated) {
        fvgs.push({
          type: 'BEARISH',
          timeframe,
          top: Number(top.toFixed(2)),
          bottom: Number(bottom.toFixed(2)),
          candleTime: candle2.openTime,
          mitigated: false
        });
      }
    }
  }

  return fvgs.slice(-3);
}

export function detectSweep(klines: Kline[], timeframe: string, currentPrice?: number): SweepSignal | null {
  if (klines.length < 20) return null;

  // Prioritaskan candle PALING BARU (reverse)
  const recentCandles = klines.slice(-4).reverse();

  for (const c of recentCandles) {
    const bodySize = Math.abs(c.close - c.open);
    const totalRange = c.high - c.low;
    if (totalRange === 0) continue;

    const lowerWick = Math.min(c.open, c.close) - c.low;
    const upperWick = c.high - Math.max(c.open, c.close);

    // Bullish Sweep: Jarum bawah panjang & harga saat ini BELUM menembus ke bawah wick low
    // (Jika harga sudah di bawah wick, sweep tersebut sudah tertembus/invalid)
    if (lowerWick >= bodySize * 2.2 && lowerWick >= totalRange * 0.55) {
      if (currentPrice === undefined || currentPrice >= c.low) {
        return {
          type: 'BULLISH_SWEEP',
          wickPrice: c.low,
          rejectionRatio: Number((lowerWick / (bodySize || 1)).toFixed(2)),
          timeframe,
          timestamp: c.openTime
        };
      }
    }

    // Bearish Sweep: Jarum atas panjang & harga saat ini BELUM menembus ke atas wick high
    // (Jika harga sudah tembus di atas wick, sweep sudah BATAL/Breakout!)
    if (upperWick >= bodySize * 2.2 && upperWick >= totalRange * 0.55) {
      if (currentPrice === undefined || currentPrice <= c.high) {
        return {
          type: 'BEARISH_SWEEP',
          wickPrice: c.high,
          rejectionRatio: Number((upperWick / (bodySize || 1)).toFixed(2)),
          timeframe,
          timestamp: c.openTime
        };
      }
    }
  }

  return null;
}

export function evaluateMarket(params: {
  klines15m: Kline[];
  klines1h: Kline[];
  klines4h: Kline[];
  klines1d: Kline[];
  currentPrice: number;
}): MarketAnalysis {
  const { klines15m, klines1h, klines4h, klines1d, currentPrice } = params;

  // 1. Indikator
  const rsi15m = calculateRSI(klines15m.map(k => k.close));
  const rsi4h = calculateRSI(klines4h.map(k => k.close));
  const rsi1d = calculateRSI(klines1d.map(k => k.close));

  // 2. FVG & Sweep
  const fvg15m = detectFVGs(klines15m, '15m');
  const fvg1h = detectFVGs(klines1h, '1h');
  const fvg4h = detectFVGs(klines4h, '4h');
  const allFVGs = [...fvg4h, ...fvg1h, ...fvg15m];

  const sweep15m = detectSweep(klines15m, '15m', currentPrice);
  const sweep1h = detectSweep(klines1h, '1h', currentPrice);
  const sweep4h = detectSweep(klines4h, '4h', currentPrice);
  const activeSweep = sweep4h || sweep1h || sweep15m;

  // 3. Checklist Faktor Konfirmasi dengan Dynamic HTF Zone
  const details: string[] = [];
  let score = 0;

  // Dynamic HTF Zone berbasis 30-Day Range dari klines1d
  const dRangeLows = klines1d.slice(-30).map(k => k.low);
  const dRangeHighs = klines1d.slice(-30).map(k => k.high);
  const htfLowest = dRangeLows.length > 0 ? Math.min(...dRangeLows) : 54500;
  const htfHighest = dRangeHighs.length > 0 ? Math.max(...dRangeHighs) : 79000;
  const htfRange = htfHighest - htfLowest;

  const dynamicDemandTop = htfLowest + htfRange * 0.30; // Lower 30% area
  const dynamicSupplyBottom = htfHighest - htfRange * 0.25; // Upper 25% area

  const inHTFDemand = currentPrice >= htfLowest * 0.98 && currentPrice <= dynamicDemandTop;
  const inHTFSupply = currentPrice >= dynamicSupplyBottom && currentPrice <= htfHighest * 1.02;
  const nearHTFLevel = inHTFDemand || inHTFSupply;

  if (nearHTFLevel) {
    score += 1;
    details.push(inHTFDemand
      ? `✅ Berada di Area Akumulasi Demand ($${Math.round(htfLowest).toLocaleString()} - $${Math.round(dynamicDemandTop).toLocaleString()})`
      : `✅ Berada di Area Distribusi Supply ($${Math.round(dynamicSupplyBottom).toLocaleString()} - $${Math.round(htfHighest).toLocaleString()})`);
  } else {
    details.push('❌ Harga berada di area nanggung (Mid-Range)');
  }

  const hasSweep = activeSweep !== null;
  if (hasSweep) {
    score += 1;
    const sweepLabel = activeSweep.type === 'BULLISH_SWEEP' ? 'Bullish Sweep (Potensi BUY/LONG)' : 'Bearish Sweep (Potensi SHORT)';
    details.push(`✅ Terdeteksi ${sweepLabel} di TF ${activeSweep.timeframe} (Jarum ke $${activeSweep.wickPrice.toLocaleString()})`);
  } else {
    details.push('❌ Tidak ada sapuan likuiditas (Sweep) baru terdeteksi');
  }

  const mssWindow = klines15m.slice(-15, -3);
  let isMSSBullish = false;
  let isMSSBearish = false;
  if (mssWindow.length >= 3) {
    const lastHigh15m = Math.max(...mssWindow.map(k => k.high));
    const lastLow15m = Math.min(...mssWindow.map(k => k.low));
    const recentClose15m = klines15m[klines15m.length - 1].close;
    isMSSBullish = recentClose15m > lastHigh15m;
    isMSSBearish = recentClose15m < lastLow15m;
  }

  if (isMSSBullish || isMSSBearish) {
    score += 1;
    details.push(`✅ Market Structure Shift (${isMSSBullish ? 'Bullish' : 'Bearish'}) terkonfirmasi di TF 15M`);
  } else {
    details.push('❌ Struktur belum break level kunci (MSS belum lengkap)');
  }

  const activeFVGInRange = allFVGs.find(f => currentPrice >= f.bottom && currentPrice <= f.top);
  const nearFVG = allFVGs.length > 0 && activeFVGInRange !== undefined;
  if (nearFVG) {
    score += 1;
    details.push(`✅ Masuk celah magnet FVG ${activeFVGInRange.type} (${activeFVGInRange.timeframe}: $${activeFVGInRange.bottom} - $${activeFVGInRange.top})`);
  } else if (allFVGs.length > 0) {
    details.push(`ℹ️ FVG terdekat: ${allFVGs[0].type} (${allFVGs[0].timeframe}: $${allFVGs[0].bottom} - $${allFVGs[0].top})`);
  } else {
    details.push('❌ Tidak ada celah FVG segar di dekat harga');
  }

  const isRSIExtreme = rsi4h <= 32 || rsi4h >= 68 || rsi15m <= 25 || rsi15m >= 75;
  if (isRSIExtreme) {
    score += 1;
    const rsiContext = rsi4h <= 32 ? '(Jenuh Jual / Sinyal BUY)' : rsi4h >= 68 ? '(Jenuh Beli / Sinyal SHORT)' : '';
    details.push(`✅ Momentum Ekstrim ${rsiContext}: RSI 4H = ${rsi4h} / RSI 15M = ${rsi15m}`);
  } else {
    details.push(`ℹ️ Momentum Netral: RSI 4H = ${rsi4h} / RSI 15M = ${rsi15m}`);
  }

  let grade: 'GRADE A' | 'GRADE B' | 'GRADE C' = 'GRADE C';
  let verdict: 'LAYAK ENTRI (HIGH CONVICTION)' | 'WAIT & SEE (PERLU KONFIRMASI)' | 'JANGAN ENTRI (TIDAK LAYAK)' = 'JANGAN ENTRI (TIDAK LAYAK)';

  if (score >= 4) {
    grade = 'GRADE A';
    verdict = 'LAYAK ENTRI (HIGH CONVICTION)';
  } else if (score >= 2) {
    grade = 'GRADE B';
    verdict = 'WAIT & SEE (PERLU KONFIRMASI)';
  } else {
    grade = 'GRADE C';
    verdict = 'JANGAN ENTRI (TIDAK LAYAK)';
  }

  // Setup R:R Bias
  let isLongBias = true;
  if (inHTFDemand && !isMSSBearish) {
    // Di zona akumulasi demand macro ($55k - $63k), bias utama adalah LONG kecuali ada breakdown struktur MSS
    isLongBias = true;
  } else if (inHTFSupply && !isMSSBullish) {
    // Di zona distribusi supply macro ($73k+), bias utama adalah SHORT
    isLongBias = false;
  } else if (activeSweep) {
    isLongBias = activeSweep.type === 'BULLISH_SWEEP';
  } else if (isMSSBearish || rsi4h >= 68) {
    isLongBias = false;
  } else if (isMSSBullish || rsi4h <= 32) {
    isLongBias = true;
  } else {
    isLongBias = currentPrice < (htfLowest + htfRange * 0.5);
  }

  let suggestedPlan: MarketAnalysis['suggestedPlan'];

  if (isLongBias) {
    const lowestWick = activeSweep && activeSweep.type === 'BULLISH_SWEEP' ? activeSweep.wickPrice : Math.min(...klines4h.slice(-10).map(k => k.low));
    const slPrice = Math.min(lowestWick * 0.995, currentPrice * 0.96);
    const risk = currentPrice - slPrice;
    const tp1Price = currentPrice + risk * 1.8;
    const tp2Price = currentPrice + risk * 3.5;
    const rrRatio = (risk > 0) ? (3.5).toFixed(1) : '3.0';

    suggestedPlan = {
      action: 'LONG',
      entryZone: `$${(currentPrice * 0.995).toFixed(1)} - $${currentPrice.toFixed(1)}`,
      stopLoss: `$${slPrice.toFixed(1)} (Di bawah Swing Low)`,
      takeProfit1: `$${tp1Price.toFixed(1)} (Target R:R 1:1.8)`,
      takeProfit2: `$${tp2Price.toFixed(1)} (Target Utama R:R 1:3.5)`,
      riskReward: `1 : ${rrRatio} (Risk $${risk.toFixed(0)} / Target +$${(risk * 3.5).toFixed(0)})`
    };
  } else {
    const highestWick = activeSweep && activeSweep.type === 'BEARISH_SWEEP' ? activeSweep.wickPrice : Math.max(...klines4h.slice(-10).map(k => k.high));
    const slPrice = Math.max(highestWick * 1.005, currentPrice * 1.04);
    const risk = slPrice - currentPrice;
    const tp1Price = currentPrice - risk * 1.8;
    const tp2Price = currentPrice - risk * 3.5;
    const rrRatio = (risk > 0) ? (3.5).toFixed(1) : '3.0';

    suggestedPlan = {
      action: 'SHORT',
      entryZone: `$${currentPrice.toFixed(1)} - $${(currentPrice * 1.005).toFixed(1)}`,
      stopLoss: `$${slPrice.toFixed(1)} (Di atas Swing High)`,
      takeProfit1: `$${tp1Price.toFixed(1)} (Target R:R 1:1.8)`,
      takeProfit2: `$${tp2Price.toFixed(1)} (Target Utama R:R 1:3.5)`,
      riskReward: `1 : ${rrRatio} (Risk $${risk.toFixed(0)} / Target +$${(risk * 3.5).toFixed(0)})`
    };
  }

  // SINKRONISASI & DETEKTOR OTOMATIS STATUS POSISI AKTIF (RUNNING / TP_HIT / SL_HIT)
  let activeTrade: ActiveTradeStatus | undefined = undefined;

  let tradeConfig: {
    enabled: boolean;
    pair: string;
    action: 'LONG' | 'SHORT';
    entryPrice: number;
    stopLossPrice: number;
    takeProfitPrice: number;
    leverage: number;
    sizeBtc: number;
    entries?: any[];
  } = {
    enabled: true,
    pair: 'BTCUSDT Perpetual Futures',
    action: 'LONG',
    entryPrice: 59306.7,
    stopLossPrice: 58500,
    takeProfitPrice: 74084,
    leverage: 2,
    sizeBtc: 0.0003
  };

  try {
    const configPath = path.resolve(process.cwd(), 'config', 'active_trade.json');
    if (fs.existsSync(configPath)) {
      const fileData = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      tradeConfig = { ...tradeConfig, ...fileData };
    }
  } catch (err) {
    // fallback gracefully
  }

  // Override dari env jika tersedia
  if (process.env.ACTIVE_TRADE_ENABLED !== undefined) {
    tradeConfig.enabled = process.env.ACTIVE_TRADE_ENABLED !== 'false';
  }
  if (process.env.ACTIVE_TRADE_ENTRY) tradeConfig.entryPrice = parseFloat(process.env.ACTIVE_TRADE_ENTRY);
  if (process.env.ACTIVE_TRADE_SL) tradeConfig.stopLossPrice = parseFloat(process.env.ACTIVE_TRADE_SL);
  if (process.env.ACTIVE_TRADE_TP) tradeConfig.takeProfitPrice = parseFloat(process.env.ACTIVE_TRADE_TP);
  if (process.env.ACTIVE_TRADE_LEVERAGE) tradeConfig.leverage = parseFloat(process.env.ACTIVE_TRADE_LEVERAGE);
  if (process.env.ACTIVE_TRADE_SIZE) tradeConfig.sizeBtc = parseFloat(process.env.ACTIVE_TRADE_SIZE);

  if (tradeConfig.enabled) {
    const entryPrice = tradeConfig.entryPrice;
    const slPrice = tradeConfig.stopLossPrice;
    const tpPrice = tradeConfig.takeProfitPrice;
    const leverage = tradeConfig.leverage;
    const sizeBtc = tradeConfig.sizeBtc;

    let status: 'RUNNING' | 'TP_HIT' | 'SL_HIT' = 'RUNNING';
    if (tradeConfig.action === 'LONG') {
      if (currentPrice >= tpPrice) {
        status = 'TP_HIT';
      } else if (currentPrice <= slPrice) {
        status = 'SL_HIT';
      }
    } else {
      if (currentPrice <= tpPrice) {
        status = 'TP_HIT';
      } else if (currentPrice >= slPrice) {
        status = 'SL_HIT';
      }
    }

    const floatingPoints = tradeConfig.action === 'LONG' ? (currentPrice - entryPrice) : (entryPrice - currentPrice);
    const floatingPercent = Number(((floatingPoints / entryPrice) * 100 * leverage).toFixed(2));
    const floatingUsdt = Number((floatingPoints * sizeBtc).toFixed(4));
    const distanceToTp = Number(Math.abs(tpPrice - currentPrice).toFixed(1));
    const isRiskFree = tradeConfig.action === 'LONG' ? (slPrice >= entryPrice) : (slPrice <= entryPrice);
    const guaranteedMinProfitUsdt = Number((Math.abs(slPrice - entryPrice) * sizeBtc).toFixed(4));

    activeTrade = {
      pair: tradeConfig.pair,
      action: tradeConfig.action,
      status,
      leverage,
      entryPrice,
      stopLossPrice: slPrice,
      takeProfitPrice: tpPrice,
      sizeBtc,
      currentPrice,
      floatingPoints: Number(floatingPoints.toFixed(1)),
      floatingPercent,
      floatingUsdt,
      distanceToTp,
      isRiskFree,
      guaranteedMinProfitUsdt,
      entries: tradeConfig.entries
    };
  }

  // DETEKSI ANCAMAN DUMP / PEMBALIKAN ARAH BERDASARKAN DATA FAKTA
  let threatWarning: ThreatWarning | undefined = undefined;

  if (activeTrade && activeTrade.status === 'RUNNING') {
    const threatReasons: string[] = [];
    let isSevere = false;

    const isLong = activeTrade.action === 'LONG';
    const distanceToSl = isLong
      ? currentPrice - activeTrade.stopLossPrice
      : activeTrade.stopLossPrice - currentPrice;

    // 1. Level Bahaya Kritis: Jarak harga ke SL < $700
    if (distanceToSl < 700) {
      isSevere = true;
      threatReasons.push(`🚨 Harga mendekati level Stop Loss ($${activeTrade.stopLossPrice.toLocaleString()})! Sisa jarak: $${distanceToSl.toFixed(1)} poin.`);
    }

    // 2. Market Structure Shift melawan posisi
    if (isLong && isMSSBearish) {
      threatReasons.push(`📉 Terjadi Market Structure Shift (MSS) Bearish di TF 15M (Harga tembus swing low lokal).`);
    } else if (!isLong && isMSSBullish) {
      threatReasons.push(`📈 Terjadi Market Structure Shift (MSS) Bullish di TF 15M (Harga tembus swing high lokal).`);
    }

    // 3. Terdeteksi Sweep melawan posisi (Hanya jika harga belum menembus wick tersebut)
    if (isLong && activeSweep && activeSweep.type === 'BEARISH_SWEEP' && currentPrice <= activeSweep.wickPrice) {
      threatReasons.push(`🪡 Terdeteksi Bearish Sweep di TF ${activeSweep.timeframe} (Jarum penolakan ke $${activeSweep.wickPrice.toLocaleString()}).`);
    } else if (!isLong && activeSweep && activeSweep.type === 'BULLISH_SWEEP' && currentPrice >= activeSweep.wickPrice) {
      threatReasons.push(`🪡 Terdeteksi Bullish Sweep di TF ${activeSweep.timeframe} (Jarum penolakan ke $${activeSweep.wickPrice.toLocaleString()}).`);
    }

    // 4. Momentum RSI ekstrem melawan posisi
    if (isLong && rsi15m <= 30) {
      threatReasons.push(`⚡ Tekanan jual tinggi: RSI 15M anjlok ke angka ${rsi15m} (Jenuh jual lokal).`);
    } else if (!isLong && rsi15m >= 70) {
      threatReasons.push(`⚡ Tekanan beli tinggi: RSI 15M pump ke angka ${rsi15m} (Jenuh beli lokal).`);
    }

    if (threatReasons.length > 0) {
      const riskFreeLabel = activeTrade.isRiskFree ? 'BEP+ Kebal Rugi' : 'masih di bawah/di atas entri';
      threatWarning = {
        severity: isSevere ? 'DANGER' : 'WARNING',
        title: isSevere ? '🚨 BAHAYA: HARGA MENDEKATI STOP LOSS!' : '⚠️ PERINGATAN PASAR (POTENSI PEMBALIKAN ARAH)',
        triggerReason: threatReasons[0],
        reasons: threatReasons,
        distanceToSl: Number(distanceToSl.toFixed(1)),
        recommendations: {
          hodlReason: `🛡️ <b>PILIHAN 1 (HODL DISIPLIN):</b> Stop Loss lu di $${activeTrade.stopLossPrice.toLocaleString()} berstatus ${riskFreeLabel}. Jika pergerakan ini hanya retest likuiditas sebelum lanjut ke target TP $${activeTrade.takeProfitPrice.toLocaleString()}, posisi lu tetap utuh. Kalaupun tersentuh SL, ${activeTrade.isRiskFree ? 'modal lu 100% aman + profit minimum $' + activeTrade.guaranteedMinProfitUsdt + ' USDT' : 'kerugian terbatas sesuai risk plan'}.`,
          secureProfitReason: `💰 <b>PILIHAN 2 (SECURE SEKARANG):</b> Jika lu ingin mengunci floating profit saat ini (${activeTrade.floatingPercent >= 0 ? '+' : ''}${activeTrade.floatingPercent}% / ${activeTrade.floatingUsdt >= 0 ? '+' : ''}${activeTrade.floatingUsdt} USDT), lu bisa tutup posisi sebagian atau penuh di Bitget sekarang.`
        }
      };
    }
  }

  return {
    symbol: 'BTCUSDT Perpetual Futures',
    currentPrice,
    timestamp: new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
    rsi4h,
    rsi1d,
    rsi15m,
    unmitigatedFVGs: allFVGs,
    activeSweep,
    score,
    grade,
    verdict,
    confirmations: {
      htfZone: nearHTFLevel,
      liquiditySweep: hasSweep,
      mssStructure: isMSSBullish || isMSSBearish,
      fvgAlignment: nearFVG,
      rsiExtremeOrDiv: isRSIExtreme
    },
    details,
    suggestedPlan,
    activeTrade,
    threatWarning
  };
}
