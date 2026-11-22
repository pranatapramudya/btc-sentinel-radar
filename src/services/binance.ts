import { Kline } from '../types/index.js';

// Futures-first endpoints:
// fapi.binance.com = Official Futures API (mungkin diblokir ISP Indonesia)
// data-api.binance.vision = Official Spot mirror (fallback jika Futures diblokir, harga mendekati tapi bukan persis Futures)
// api.binance.com = Spot API standar (fallback terakhir)
const FUTURES_ENDPOINTS = [
  'https://fapi.binance.com',
];

const SPOT_FALLBACK_ENDPOINTS = [
  'https://data-api.binance.vision',
  'https://api.binance.com',
];

const FETCH_TIMEOUT_MS = 10_000; // 10 detik hard timeout per request

function fetchWithTimeout(url: string, timeoutMs: number = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: controller.signal,
  }).finally(() => clearTimeout(timer));
}

/**
 * Mengambil data lilin (klines) resmi & real-time dari Binance Futures API.
 * Fallback ke Spot API jika Futures endpoint diblokir ISP (TrustPositif).
 */
export async function getFuturesKlines(symbol: string = 'BTCUSDT', interval: string = '15m', limit: number = 100): Promise<Kline[]> {
  let lastError: any = null;

  // Prioritas 1: Coba Futures API
  for (const base of FUTURES_ENDPOINTS) {
    try {
      const url = `${base}/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
      const response = await fetchWithTimeout(url);
      if (!response.ok) continue;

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

  // Prioritas 2: Fallback ke Spot API (harga mendekati, tidak identik)
  console.warn('⚠️ Futures API tidak tersedia, fallback ke Spot API klines.');
  for (const base of SPOT_FALLBACK_ENDPOINTS) {
    try {
      const url = `${base}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
      const response = await fetchWithTimeout(url);
      if (!response.ok) continue;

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

  throw new Error(`Gagal mengambil data Binance klines (${interval}): ${lastError?.message || 'Network error'}`);
}

/**
 * Mengambil harga live terakhir BTCUSDT — prioritas Futures Mark Price
 */
export async function getLivePrice(symbol: string = 'BTCUSDT'): Promise<number> {
  // Prioritas 1: Futures ticker
  for (const base of FUTURES_ENDPOINTS) {
    try {
      const url = `${base}/fapi/v2/ticker/price?symbol=${symbol}`;
      const response = await fetchWithTimeout(url);
      if (response.ok) {
        const data = await response.json() as { price: string };
        return parseFloat(data.price);
      }
    } catch (err) {
      // coba endpoint berikutnya
    }
  }

  // Prioritas 2: Fallback ke Spot price
  console.warn('⚠️ Futures ticker tidak tersedia, fallback ke Spot price.');
  for (const base of SPOT_FALLBACK_ENDPOINTS) {
    try {
      const url = `${base}/api/v3/ticker/price?symbol=${symbol}`;
      const response = await fetchWithTimeout(url);
      if (response.ok) {
        const data = await response.json() as { price: string };
        return parseFloat(data.price);
      }
    } catch (err) {
      // coba endpoint berikutnya
    }
  }

  throw new Error('Gagal mengambil harga live Binance dari semua endpoint (Futures + Spot).');
}
