import fs from 'fs';
import path from 'path';
import { MarketAnalysis } from '../types/index.js';

export interface RadarState {
  lastAlertTime: number;
  lastPrice: number;
  lastGrade: string;
  lastVerdict: string;
  lastTradeStatus: string;
  lastThreatSeverity: string | null;
  lastReportedPnlPercent: number;
  lastReason?: string;
}

const STATE_FILE = path.resolve(process.cwd(), 'data', 'radar_state.json');

export function loadRadarState(): RadarState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    }
  } catch (err) {
    // fallback
  }

  return {
    lastAlertTime: 0,
    lastPrice: 0,
    lastGrade: '',
    lastVerdict: '',
    lastTradeStatus: 'NONE',
    lastThreatSeverity: null,
    lastReportedPnlPercent: 0
  };
}

export function saveRadarState(state: RadarState): void {
  try {
    const dir = path.dirname(STATE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err: any) {
    console.error('⚠️ Gagal menyimpan radar state:', err.message);
  }
}

/**
 * Filter Institusional Cerdas untuk Mencegah Spam Notifikasi di Telegram:
 * Hanya kirim jika ada event penting:
 * 1. Trade Closed (TP atau SL hit)
 * 2. Ancaman Bahaya / Dump Alert baru muncul
 * 3. Status Grade pasar berubah menjadi Grade A
 * 4. Milestone Floating PnL bertambah/berkurang signifikan (>= 4.0%)
 * 5. Heartbeat berkala setiap 4 jam agar user tahu sistem radar tetap 100% online
 */
export function shouldSendAlert(
  analysis: MarketAnalysis,
  state: RadarState,
  isForce: boolean = false
): { send: boolean; reason: string } {
  if (isForce) return { send: true, reason: 'MANUAL_FORCE_SCAN' };

  // Scan perdana jika belum pernah mengirim alert sama sekali
  if (state.lastAlertTime === 0) {
    return { send: true, reason: 'INITIAL_RADAR_BOOTSTRAP' };
  }

  // 1. URGENT: Status Trade berubah menjadi TP_HIT atau SL_HIT
  if (analysis.activeTrade) {
    if (analysis.activeTrade.status !== 'RUNNING' && state.lastTradeStatus === 'RUNNING') {
      return { send: true, reason: `TRADE_${analysis.activeTrade.status}` };
    }
  }

  // 2. CRITICAL WARNING: Ada dump atau sinyal balik arah mengancam posisi
  if (analysis.threatWarning) {
    if (!state.lastThreatSeverity || state.lastThreatSeverity !== analysis.threatWarning.severity) {
      return { send: true, reason: `THREAT_${analysis.threatWarning.severity}` };
    }
  } else if (state.lastThreatSeverity) {
    // Ancaman mereda / pasar kembali stabil
    return { send: true, reason: 'THREAT_CLEARED' };
  }

  // 3. GRADE A: Peluang entri Grade A baru muncul
  if (analysis.grade === 'GRADE A' && state.lastGrade !== 'GRADE A') {
    return { send: true, reason: 'GRADE_A_SETUP_APPEARED' };
  }

  // 4. PNL MILESTONE: PnL bergerak signifikan >= 4.0% dibanding alert terakhir
  if (analysis.activeTrade && analysis.activeTrade.status === 'RUNNING') {
    const pnlDiff = Math.abs(analysis.activeTrade.floatingPercent - (state.lastReportedPnlPercent || 0));
    if (pnlDiff >= 4.0) {
      return { send: true, reason: `PNL_MILESTONE_DELTA_${pnlDiff.toFixed(1)}%` };
    }
  }

  // 5. PERIODIC HEARTBEAT: Setiap 4 jam (14.400.000 ms)
  const now = Date.now();
  const fourHoursMs = 4 * 60 * 60 * 1000;
  if (now - state.lastAlertTime >= fourHoursMs) {
    return { send: true, reason: 'PERIODIC_HEARTBEAT_4H' };
  }

  return { send: false, reason: 'SUPPRESSED_NO_SIGNIFICANT_CHANGE' };
}
