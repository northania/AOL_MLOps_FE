import {
  addDaysToIsoDate,
  compareIsoDates,
  isValidIsoDate,
  parseIsoDateParts,
} from "@/lib/formatters"

export const MOCK_HEALTH = {
  status: "ok",
  data_from: "2022-08-04",
  data_until: "2026-02-18",
  model: "LightGBM + Optuna",
  trained_until: "2025-08-21",
  test_mae: 11.7,
  api_disk_in_sync: true,
  data_updated_at: "2026-02-18T01:00:00+07:00",
  prediction_issued_at: "2026-02-18T01:00:05+07:00",
  public_reload_mode: "demo",
}

const MOCK_CATEGORY_SPECS = [
  {
    max: 15.5,
    category: "Baik",
    color: "#16A34A",
    advice: "Kualitas udara baik untuk seluruh aktivitas di luar ruangan.",
  },
  {
    max: 55.4,
    category: "Sedang",
    color: "#2563EB",
    advice: "Kelompok sensitif sebaiknya mengurangi aktivitas berat di luar ruangan.",
  },
  {
    max: 150.4,
    category: "Tidak Sehat",
    color: "#EAB308",
    advice: "Kurangi aktivitas berat di luar ruangan dan gunakan masker bila perlu.",
  },
  {
    max: 250.4,
    category: "Sangat Tidak Sehat",
    color: "#DC2626",
    advice: "Hindari aktivitas fisik berat di luar ruangan; tetap di dalam ruangan.",
  },
  {
    max: Infinity,
    category: "Berbahaya",
    color: "#111827",
    advice: "Tetap berada di dalam ruangan dan ikuti imbauan kualitas udara setempat.",
  },
]

function roundOneDecimal(num) {
  return Math.round(num * 10) / 10
}

function getMockIspuSpec(pm25) {
  return MOCK_CATEGORY_SPECS.find((item) => pm25 <= item.max) ?? MOCK_CATEGORY_SPECS[1]
}

function deterministicPm25ForDate(dateStr) {
  const parts = parseIsoDateParts(dateStr)
  if (!parts) return 38.4
  const dayIndex = parts.year * 372 + parts.month * 31 + parts.day
  const wave = Math.sin(dayIndex * 0.42) * 10.5 + Math.cos(dayIndex * 0.17) * 5.2
  return roundOneDecimal(Math.max(12.0, 42.0 + wave))
}

/**
 * Pola 30 hari deterministik untuk contoh utama (2026-01-10 & 2026-02-18)
 * dan tanggal valid lainnya.
 *
 * PERTANYAAN UNTUK BACKEND:
 * Untuk tanggal dekat awal dataset (misalnya date = data_from + 14 hari = "2022-08-18"),
 * jumlah hari tersedia dari data_from hingga date hanya 15 hari.
 * Mock ini hanya mengembalikan hari sejak data_from (tanpa mengarang tanggal sebelum data_from).
 * Perlu dikonfirmasi apakah endpoint /predict backend melakukan hal yang sama
 * atau tetap memaksa 30 hari (atau menaikkan batas minimal date ke data_from + 29 hari).
 */
function buildMockHistory(endDate, dataFrom) {
  const thirtyDaysStart = addDaysToIsoDate(endDate, -29)
  const startDate =
    compareIsoDates(thirtyDaysStart, dataFrom) < 0 ? dataFrom : thirtyDaysStart

  const points = []
  let cursor = startDate
  while (compareIsoDates(cursor, endDate) <= 0) {
    let pm25 = deterministicPm25ForDate(cursor)
    if (cursor === endDate && (endDate === "2026-01-10" || endDate === "2026-02-18")) {
      pm25 = 38.4
    }
    points.push({ date: cursor, pm25 })
    cursor = addDaysToIsoDate(cursor, 1)
  }
  return points
}

/**
 * Menghasilkan respons mock untuk GET /predict dan GET /predict?date=YYYY-MM-DD.
 * Mengikuti batas backend (lag maksimum 30 hari -> data_from + 30 hari) serta status 400/422.
 */
export function buildMockPredictResponse(dateParam) {
  const minDate = addDaysToIsoDate(MOCK_HEALTH.data_from, 30)
  const maxDate = MOCK_HEALTH.data_until
  const resolvedDate = dateParam || maxDate

  if (!isValidIsoDate(resolvedDate)) {
    return {
      ok: false,
      status: 422,
      detail: "Format tanggal tidak valid. Gunakan format YYYY-MM-DD.",
    }
  }

  if (
    compareIsoDates(resolvedDate, minDate) < 0 ||
    compareIsoDates(resolvedDate, maxDate) > 0
  ) {
    return {
      ok: false,
      status: 400,
      detail: `Tanggal harus berada antara ${minDate} dan ${maxDate}.`,
    }
  }

  const targetDate = addDaysToIsoDate(resolvedDate, 1)
  const history = buildMockHistory(resolvedDate, MOCK_HEALTH.data_from)
  const todayPm25 = history[history.length - 1]?.pm25 ?? 38.4

  // Contoh utama sesuai docs/backend-contract.pdf dan screenshot desain
  if (resolvedDate === "2026-02-18") {
    return {
      ok: true,
      data: {
        date: "2026-02-18",
        target_date: "2026-02-19",
        today_pm25: 38.4,
        pm25: 41.2,
        category: "Sedang",
        color: "#2563EB",
        advice: "Kelompok sensitif sebaiknya mengurangi aktivitas berat di luar ruangan.",
        actual: null,
        actual_category: null,
        error: null,
        category_match: null,
        history,
      },
    }
  }

  if (resolvedDate === "2026-01-10") {
    return {
      ok: true,
      data: {
        date: "2026-01-10",
        target_date: "2026-01-11",
        today_pm25: 38.4,
        pm25: 41.2,
        category: "Sedang",
        color: "#2563EB",
        advice: "Kelompok sensitif sebaiknya mengurangi aktivitas berat di luar ruangan.",
        actual: 44.9,
        actual_category: "Sedang",
        error: 3.7,
        category_match: true,
        history,
      },
    }
  }

  const parts = parseIsoDateParts(resolvedDate)
  const delta = roundOneDecimal(Math.sin((parts.day + parts.month) * 0.9) * 6.0)
  const pm25 = roundOneDecimal(Math.max(8.0, todayPm25 + delta))
  const predSpec = getMockIspuSpec(pm25)

  const hasActual = compareIsoDates(resolvedDate, maxDate) < 0
  const actual = hasActual ? deterministicPm25ForDate(targetDate) : null
  const actualSpec = actual !== null ? getMockIspuSpec(actual) : null

  return {
    ok: true,
    data: {
      date: resolvedDate,
      target_date: targetDate,
      today_pm25: todayPm25,
      pm25,
      category: predSpec.category,
      color: predSpec.color,
      advice: predSpec.advice,
      actual,
      actual_category: actualSpec ? actualSpec.category : null,
      error: actual !== null ? roundOneDecimal(Math.abs(pm25 - actual)) : null,
      category_match: actualSpec ? predSpec.category === actualSpec.category : null,
      history,
    },
  }
}

export const MOCK_MONITORING_NORMAL = {
  checked_at: "2026-02-18",
  window_days: 30,
  evaluation_pairs: 29,
  recent_mae: 12.4,
  archive_recent_mae: 12.4,
  test_mae: 11.7,
  mae_ratio: 1.06,
  drift: [
    { column: "pm2_5", p_value: 0.21, drifted: false },
    { column: "pm10", p_value: 0.03, drifted: true },
    { column: "carbon_monoxide", p_value: 0.42, drifted: false },
    { column: "nitrogen_dioxide", p_value: 0.18, drifted: false },
    { column: "ozone", p_value: 0.33, drifted: false },
  ],
  drift_share: 0.2,
  retrain_needed: false,
  simulated: false,
  thresholds: {
    mae_ratio: 1.3,
    drift_share: 0.5,
  },
  operational_forecasts: {
    operational_issued_count: 1,
    operational_evaluated_count: 0,
    operational_pending_count: 1,
    operational_mean_abs_error: null,
    operational_evaluation_status: "belum tersedia",
  },
}

export const MOCK_MONITORING_SIMULATED = {
  checked_at: "2026-02-18",
  window_days: 30,
  evaluation_pairs: 29,
  recent_mae: 12.4,
  archive_recent_mae: 12.4,
  test_mae: 11.7,
  mae_ratio: 1.06,
  drift: [
    { column: "pm2_5", p_value: 0.001, drifted: true },
    { column: "pm10", p_value: 0.03, drifted: true },
    { column: "carbon_monoxide", p_value: 0.001, drifted: true },
    { column: "nitrogen_dioxide", p_value: 0.001, drifted: true },
    { column: "ozone", p_value: 0.33, drifted: false },
  ],
  drift_share: 0.8,
  retrain_needed: true,
  simulated: true,
  thresholds: {
    mae_ratio: 1.3,
    drift_share: 0.5,
  },
  operational_forecasts: {
    operational_issued_count: 1,
    operational_evaluated_count: 0,
    operational_pending_count: 1,
    operational_mean_abs_error: null,
    operational_evaluation_status: "belum tersedia",
  },
}

export const MOCK_MODELS = {
  test_days: 180,
  served: "LightGBM + Optuna",
  models: [
    {
      name: "LightGBM + Optuna",
      mae: 11.737,
      rmse: 15.252,
      spearman_us_aqi: 0.93,
    },
    {
      name: "TFT",
      mae: 11.883,
      rmse: 15.526,
      spearman_us_aqi: 0.927,
    },
    {
      name: "LSTM",
      mae: 12.264,
      rmse: 15.381,
      spearman_us_aqi: 0.916,
    },
    {
      name: "Baseline",
      mae: 12.332,
      rmse: 16.551,
      spearman_us_aqi: 0.924,
    },
  ],
}

export const MOCK_RELOAD_RESPONSE = {
  status: "reloaded",
  trained_until: "2025-08-21",
}
