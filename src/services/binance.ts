import { Kline } from '../types/index.js';

// data-api.binance.vision adalah official public data mirror resmi dari Binance yang 100% bebas blokir ISP Indonesia tanpa butuh VPN
const BINANCE_ENDPOINTS = [
  'https://data-api.binance.vision',
  'https://api.binance.com'
];

/**
 * Mengambil data lilin (klines) resmi & real-time dari Binance API (Zero Dummy Data)
 */
export async function getFuturesKlines(symbol: string = 'BTCUSDT', interval: string = '15m', limit: number = 100): Promise<Kline[]> {
  let lastError: any = null;

  for (const base of BINANCE_ENDPOINTS) {
    try {
      const url = `${base}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      
      if (!response.ok) {
        continue;
      }

      const raw = await response.json() as any[][];
      return raw.map((item) => ({
        openTime: Number(item[0]),
        open: parseFloat(item[1]),
        high: parseFloat(item[2]),
        low: parseFloat(item[3]),
        close: parseFloat(item[4]),
        volume: parseFloat(item[5]),
        closeTime: Number(item[6])
      }));
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error(`Gagal mengambil data Binance (${interval}): ${lastError?.message || 'Network error'}`);
}

/**
 * Mengambil harga live terakhir BTCUSDT
 */
export async function getLivePrice(symbol: string = 'BTCUSDT'): Promise<number> {
  for (const base of BINANCE_ENDPOINTS) {
    try {
      const url = `${base}/api/v3/ticker/price?symbol=${symbol}`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      if (response.ok) {
        const data = await response.json() as { price: string };
        return parseFloat(data.price);
      }
    } catch (err) {
      // coba endpoint berikutnya
    }
  }
  throw new Error('Gagal mengambil harga live Binance dari semua endpoint.');
}
