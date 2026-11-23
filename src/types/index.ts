export interface Kline {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime: number;
}

export interface FVG {
  type: 'BULLISH' | 'BEARISH';
  timeframe: string;
  top: number;
  bottom: number;
  candleTime: number;
  mitigated: boolean;
}

export interface SweepSignal {
  type: 'BULLISH_SWEEP' | 'BEARISH_SWEEP';
  wickPrice: number;
  rejectionRatio: number;
  timeframe: string;
  timestamp: number;
}

export interface TradeEntryDetail {
  name: string;
  price: number;
  sizeBtc: number;
  sl: number;
}

export interface ActiveTradeStatus {
  pair: string;
  action: 'LONG' | 'SHORT';
  status: 'RUNNING' | 'TP_HIT' | 'SL_HIT';
  leverage: number;
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  sizeBtc: number;
  currentPrice: number;
  floatingPoints: number;
  floatingPercent: number;
  floatingUsdt: number;
  distanceToTp: number;
  isRiskFree: boolean;
  guaranteedMinProfitUsdt: number;
  entries?: TradeEntryDetail[];
}

export interface ThreatWarning {
  severity: 'WARNING' | 'DANGER';
  title: string;
  triggerReason: string;
  reasons: string[];
  distanceToSl: number;
  recommendations: {
    hodlReason: string;
    secureProfitReason: string;
  };
}

export interface MarketAnalysis {
  symbol: string;
  currentPrice: number;
  timestamp: string;
  rsi4h: number;
  rsi1d: number;
  rsi15m: number;
  unmitigatedFVGs: FVG[];
  activeSweep: SweepSignal | null;
  score: number; // 0 sampai 5
  grade: 'GRADE A' | 'GRADE B' | 'GRADE C';
  verdict: 'LAYAK ENTRI (HIGH CONVICTION)' | 'WAIT & SEE (PERLU KONFIRMASI)' | 'JANGAN ENTRI (TIDAK LAYAK)';
  confirmations: {
    htfZone: boolean;
    liquiditySweep: boolean;
    mssStructure: boolean;
    fvgAlignment: boolean;
    rsiExtremeOrDiv: boolean;
  };
  details: string[];
  suggestedPlan?: {
    action: 'LONG' | 'SHORT';
    entryZone: string;
    stopLoss: string;
    takeProfit1: string;
    takeProfit2: string;
    riskReward: string;
  };
  activeTrade?: ActiveTradeStatus;
  threatWarning?: ThreatWarning;
}
