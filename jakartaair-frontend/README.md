# JakartaAir Forecast — Frontend

Antarmuka web untuk memantau prakiraan PM2.5 Jakarta (H+1), eksplorasi historis (**Time Machine**), monitoring drift/galat model, dan informasi perbandingan model.

## Tech Stack

- React + Vite (JavaScript)
- Tailwind CSS v4 + shadcn/ui (Base UI preset Nova)
- React Router DOM
- Recharts

## Konfigurasi Environment

Salin `.env.example` menjadi `.env.local`:

```env
# false = terhubung ke backend FastAPI asli, true = pakai data mock lokal
VITE_USE_MOCKS=false

# Base URL backend FastAPI (tanpa trailing slash)
VITE_API_BASE_URL=http://localhost:8000
```

## Cara Menjalankan Kedua Server

### 1. Jalankan Backend (FastAPI)

Jalankan server backend dari folder saudara `../AOL_MLOps_BE` (lihat dokumentasi pada proyek backend tersebut) agar API aktif di `http://localhost:8000`.

- Dokumentasi interaktif Swagger tersedia di `http://localhost:8000/docs`.
- Skema OpenAPI tersedia di `http://localhost:8000/openapi.json`.
- Pastikan konfigurasi CORS backend (`FRONTEND_ORIGINS`) mengizinkan origin frontend `http://localhost:5173` (default sesuai kontrak API).

### 2. Jalankan Frontend (Vite)

Di folder proyek ini (`jakartaair-frontend`):

```bash
npm install
npm run dev
```

Frontend akan berjalan di `http://localhost:5173`. Jika `VITE_USE_MOCKS=false`, semua halaman mengambil data langsung dari `http://localhost:8000`.

## Pemeriksaan Kode dan Build

```bash
# Cek aturan ESLint
npm run lint

# Build produksi ke folder dist/
npm run build
```

## Mode Mock (Opsional)

Untuk menguji antarmuka tanpa backend aktif, ubah `.env.local` menjadi `VITE_USE_MOCKS=true` lalu jalankan ulang `npm run dev`. Parameter URL opsional saat `VITE_USE_MOCKS=true`:

- `?mockDelay=1500` — mensimulasikan loading lambat.
- `?mockError=health` (atau `predict`, `monitoring`, `models`, `reload`) — mensimulasikan kegagalan endpoint.
- `?mockEmpty=models` — mensimulasikan daftar perbandingan model kosong.
