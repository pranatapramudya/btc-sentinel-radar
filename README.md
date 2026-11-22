# 🎯 BTC Futures Sentinel Radar

> **Institutional-Grade Bitcoin Futures Intelligence Scanner**  
> *100% Real Binance Futures API Data | No Dummy Data | FVG Confluence & Liquidity Sweep Detection | Grade A Setup Filter*

---

## 🌟 Apa Ini?
Sistem radar otomatis yang memantau pergerakan harga **Bitcoin Futures (BTCUSDT)** secara 24/7 di cloud (atau lokal), melakukan kalkulasi 5 faktor konfirmasi institusional (*Smart Money Concepts*), dan hanya mengirimkan alert ke **Telegram** jika setup berada di **Grade A** atau **Grade B**.

Sistem ini **bukan bot spekulasi buta**, melainkan **Asisten Intelijen Pribadi** yang memberikan evaluasi objektif: **LAYAK ENTRI** atau **JANGAN ENTRI (WAIT & SEE)**.

---

## 📊 Sistem Penilaian Setup (Grade A - C)

Setiap 5 atau 15 menit, sistem memvalidasi **5 Faktor Konfirmasi Emas**:
1. **HTF Key Level:** Berada di area High-Timeframe Demand ($55k - $59k) atau Supply ($74k - $79k).
2. **Liquidity Sweep:** Terdeteksi jarum sapuan likuiditas (Pin Bar / Hammer) yang membantai Stop Loss retail.
3. **MSS / CHoCH:** Struktur tangga turun di TF 15M resmi patah (*Market Structure Shift*) dengan lilin tebal.
4. **Fair Value Gap (FVG):** Harga masuk atau mendekati celah magnet FVG yang belum termitigasi (*Unmitigated FVG*).
5. **Momentum Ekstrim:** RSI 4H/15M berada di level jenuh jual (< 30) atau jenuh beli (> 70).

| Skor | Grade | Status Keputusan | Rekomendasi |
| :---: | :---: | :--- | :--- |
| **4 - 5** | 🟢 **GRADE A** | **LAYAK ENTRI (HIGH CONVICTION)** | Eksekusi dengan Stop Loss terukur (R:R 1:3+) |
| **2 - 3** | 🟡 **GRADE B** | **WAIT & SEE (PERLU KONFIRMASI)** | Tunggu konfirmasi lilin tambahan atau kurangi risiko |
| **0 - 1** | 🔴 **GRADE C** | **JANGAN ENTRI (TIDAK LAYAK)** | Pasar di area nanggung (*No Man's Land*). Dilarang masuk! |

---

## 🚀 Cara Menjalankan

### 1. Masuk ke Direktori & Install Dependencies:
```cmd
cd /d D:\Coding\btc-sentinel-radar
npm install
```

### 2. Konfigurasi Telegram (File `.env`):
Buka file `.env`, lalu isi:
```env
TELEGRAM_BOT_TOKEN=token_bot_lu_dari_botfather
TELEGRAM_CHAT_ID=2079693450
SCAN_INTERVAL_MINUTES=5
```
*(Catatan: Jika token belum diisi, sistem tetap berjalan normal dan menampilkan analisis lengkap di terminal console!)*

### 3. Tes Scanning Sekali Jalan:
```cmd
npm run scan
```

### 4. Jalankan 24 Jam di Background Lokal:
```cmd
npm start
```

### 5. Jalankan 24/7 Gratis di Cloud (Zero Daemon):
Push repo ini ke GitHub (private), tambahkan Secrets `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID`, maka **GitHub Actions (`.github/workflows/scanner.yml`) akan berjalan otomatis setiap 15 menit secara gratis selamanya!**
