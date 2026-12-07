import assert from "node:assert/strict"
import test from "node:test"
import {
  classifyForecastTarget,
  formatJakartaDateTime,
  getTodayJakartaIsoDate,
  getYesterdayJakartaIsoDate,
} from "../src/lib/formatters.js"
import {
  evaluateMonitoringBanner,
  extractOperationalSummary,
} from "../src/lib/monitoring.js"
import {
  buildTimeMachinePresets,
  isDateWithinPredictRange,
} from "../src/lib/timeMachine.js"

test("getTodayJakartaIsoDate dan getYesterdayJakartaIsoDate tepat di pergantian hari, bulan, dan tahun WIB", () => {
  // Pergantian hari tepat tengah malam WIB (17:00 UTC = 00:00 WIB)
  const beforeMidnightWib = new Date("2026-12-07T16:59:59Z") // 2026-12-07 23:59:59 WIB
  const atMidnightWib = new Date("2026-12-07T17:00:00Z") // 2026-12-08 00:00:00 WIB
  assert.equal(getTodayJakartaIsoDate(beforeMidnightWib), "2026-12-07")
  assert.equal(getYesterdayJakartaIsoDate(beforeMidnightWib), "2026-12-06")
  assert.equal(getTodayJakartaIsoDate(atMidnightWib), "2026-12-08")
  assert.equal(getYesterdayJakartaIsoDate(atMidnightWib), "2026-12-07")

  // Pergantian bulan (non-kabisat dan kabisat)
  assert.equal(
    getYesterdayJakartaIsoDate(new Date("2026-02-28T17:00:00Z")), // 2026-03-01 00:00 WIB
    "2026-02-28"
  )
  assert.equal(
    getYesterdayJakartaIsoDate(new Date("2024-02-29T17:00:00Z")), // 2024-03-01 00:00 WIB
    "2024-02-29"
  )
  assert.equal(
    getYesterdayJakartaIsoDate(new Date("2026-11-30T17:00:00Z")), // 2026-12-01 00:00 WIB
    "2026-11-30"
  )

  // Pergantian tahun di tengah malam WIB (2025-12-31 17:00 UTC = 2026-01-01 00:00 WIB)
  const newYearWib = new Date("2025-12-31T17:00:00Z")
  assert.equal(getTodayJakartaIsoDate(newYearWib), "2026-01-01")
  assert.equal(getYesterdayJakartaIsoDate(newYearWib), "2025-12-31")
})

test("classifyForecastTarget membedakan hari ini, besok, lampau, dan tanggal lain", () => {
  const today = "2026-12-08"

  const todayTarget = classifyForecastTarget("2026-12-08", today)
  assert.equal(todayTarget.kind, "today")
  assert.equal(todayTarget.label, "Prakiraan hari ini")
  assert.equal(todayTarget.isOutdated, false)

  const tomorrowTarget = classifyForecastTarget("2026-12-09", today)
  assert.equal(tomorrowTarget.kind, "tomorrow")
  assert.equal(tomorrowTarget.label, "Prakiraan besok")
  assert.equal(tomorrowTarget.isOutdated, false)

  const pastTarget = classifyForecastTarget("2026-12-06", today)
  assert.equal(pastTarget.kind, "past")
  assert.equal(pastTarget.label, "Prakiraan historis")
  assert.equal(pastTarget.isOutdated, true)

  const futureTarget = classifyForecastTarget("2026-12-11", today)
  assert.equal(futureTarget.kind, "future")
  assert.equal(futureTarget.label, "Prakiraan untuk 11 Des 2026")
  assert.equal(futureTarget.isOutdated, false)
})

test("formatJakartaDateTime memformat timestamp ke WIB dan aman jika kosong", () => {
  assert.equal(
    formatJakartaDateTime("2026-12-08T01:00:13.497687+07:00"),
    "8 Des 2026, 01:00 WIB"
  )
  assert.equal(formatJakartaDateTime(null), null)
  assert.equal(formatJakartaDateTime(""), null)
})

test("evaluateMonitoringBanner menangani 4 kombinasi pemicu, nilai tepat di ambang, null, dan inkonsistensi", () => {
  const baseThresholds = { mae_ratio: 1.3, drift_share: 0.5 }
  const twoDrifted = [
    { column: "pm2_5", drifted: true },
    { column: "pm10", drifted: true },
    { column: "carbon_monoxide", drifted: true },
    { column: "nitrogen_dioxide", drifted: false },
    { column: "ozone", drifted: false },
  ]

  const driftOnly = evaluateMonitoringBanner({
    drift: twoDrifted,
    drift_share: 0.6,
    mae_ratio: 1.05,
    retrain_needed: true,
    thresholds: baseThresholds,
  })
  assert.equal(driftOnly.title, "Perubahan pola data terdeteksi")
  assert.equal(driftOnly.driftExceeded, true)
  assert.equal(driftOnly.maeExceeded, false)

  const maeOnly = evaluateMonitoringBanner({
    drift: [{ column: "pm2_5", drifted: false }],
    drift_share: 0.0,
    mae_ratio: 1.45,
    retrain_needed: true,
    thresholds: baseThresholds,
  })
  assert.equal(maeOnly.title, "Galat prediksi meningkat")
  assert.equal(maeOnly.driftExceeded, false)
  assert.equal(maeOnly.maeExceeded, true)

  const bothExceeded = evaluateMonitoringBanner({
    drift: twoDrifted,
    drift_share: 0.6,
    mae_ratio: 1.5,
    retrain_needed: true,
    thresholds: baseThresholds,
  })
  assert.equal(bothExceeded.title, "Prioritaskan evaluasi dan latih ulang")

  const exactThreshold = evaluateMonitoringBanner({
    drift: twoDrifted,
    drift_share: 0.5,
    mae_ratio: 1.3,
    retrain_needed: false,
    thresholds: baseThresholds,
  })
  assert.equal(exactThreshold.title, "Model stabil")
  assert.equal(exactThreshold.driftExceeded, false)
  assert.equal(exactThreshold.maeExceeded, false)

  const inconsistent = evaluateMonitoringBanner({
    drift: twoDrifted,
    drift_share: 0.8,
    mae_ratio: 1.05,
    retrain_needed: false,
    thresholds: baseThresholds,
  })
  assert.equal(inconsistent.isInconsistent, true)
  assert.equal(inconsistent.retrainNeeded, false)
  assert.match(inconsistent.title, /perlu ditinjau/)

  const nullFields = evaluateMonitoringBanner({
    drift: [],
    drift_share: null,
    mae_ratio: null,
    retrain_needed: null,
    thresholds: null,
  })
  assert.equal(nullFields.driftExceeded, null)
  assert.equal(nullFields.maeExceeded, null)
})

test("extractOperationalSummary membedakan null / belum dievaluasi dengan MAE 0 yang valid", () => {
  const pendingSummary = extractOperationalSummary({
    operational_issued_count: 1,
    operational_evaluated_count: 0,
    operational_mean_abs_error: null,
  })
  assert.equal(pendingSummary.maeDisplay, "Belum tersedia")

  const zeroCountZeroMae = extractOperationalSummary({
    operational_issued_count: 1,
    operational_evaluated_count: 0,
    operational_mean_abs_error: 0,
  })
  assert.equal(zeroCountZeroMae.maeDisplay, "Belum tersedia")

  const validZeroMae = extractOperationalSummary({
    operational_issued_count: 3,
    operational_evaluated_count: 3,
    operational_mean_abs_error: 0,
  })
  assert.equal(validZeroMae.hasEvaluatedMae, true)
  assert.equal(validZeroMae.maeDisplay, "0.0 µg/m³")
})

test("buildTimeMachinePresets mendukung dataset sampai kemarin, dataset tertinggal, rentang pendek, dan health gagal", () => {
  // 1. Dataset terbaru sampai kemarin (today = 8 Des, yesterday = 7 Des, dataUntil = 7 Des)
  const upToDatePresets = buildTimeMachinePresets({
    todayIso: "2026-12-08",
    yesterdayIso: "2026-12-07",
    minPredictDate: "2022-09-03",
    dataUntil: "2026-12-07",
  })
  assert.equal(upToDatePresets.length, 3)

  assert.equal(upToDatePresets[0].title, "Prediksi hari ini")
  assert.equal(upToDatePresets[0].isoDate, "2026-12-07")
  assert.equal(upToDatePresets[0].datePairLabel, "Acuan 7 Des 2026 → target 8 Des 2026")
  assert.equal(upToDatePresets[0].badge, null)
  assert.equal(upToDatePresets[0].disabled, false)
  assert.equal(
    isDateWithinPredictRange("2026-12-07", "2022-09-03", "2026-12-07"),
    true
  )

  assert.equal(upToDatePresets[1].title, "Tanggal historis dalam rentang")
  assert.equal(upToDatePresets[1].isoDate, "2025-12-15")
  assert.equal(
    upToDatePresets[1].datePairLabel,
    "Acuan 15 Des 2025 → target 16 Des 2025"
  )
  assert.equal(upToDatePresets[1].disabled, false)

  assert.equal(upToDatePresets[2].title, "Tanggal di luar rentang")
  assert.equal(upToDatePresets[2].isoDate, "2022-09-02")
  assert.equal(upToDatePresets[2].datePairLabel, "Acuan 2 Sep 2022 → target 3 Sep 2022")
  assert.equal(upToDatePresets[2].disabled, false)

  // 2. Dataset tertinggal (dataUntil = 5 Des, yesterday = 7 Des)
  const laggingPresets = buildTimeMachinePresets({
    todayIso: "2026-12-08",
    yesterdayIso: "2026-12-07",
    minPredictDate: "2022-09-03",
    dataUntil: "2026-12-05",
  })
  assert.equal(laggingPresets[0].isoDate, "2026-12-07")
  assert.equal(laggingPresets[0].badge, "Belum tersedia dalam rentang")
  assert.match(laggingPresets[0].description, /5 Des 2026/)
  assert.equal(laggingPresets[0].disabled, false)
  assert.equal(
    isDateWithinPredictRange("2026-12-07", "2022-09-03", "2026-12-05"),
    false
  )

  // 3. Rentang sangat pendek (minPredictDate === dataUntil)
  const shortPresets = buildTimeMachinePresets({
    todayIso: "2026-12-08",
    yesterdayIso: "2026-12-07",
    minPredictDate: "2026-12-07",
    dataUntil: "2026-12-07",
  })
  assert.equal(shortPresets[1].isoDate, null)
  assert.equal(shortPresets[1].disabled, true)

  // 4. Health gagal / belum tersedia -> Prediksi hari ini aktif, berbasis rentang disabled
  const noHealthPresets = buildTimeMachinePresets({
    todayIso: "2026-12-08",
    yesterdayIso: "2026-12-07",
    minPredictDate: null,
    dataUntil: null,
  })
  assert.equal(noHealthPresets[0].disabled, false)
  assert.equal(noHealthPresets[0].isoDate, "2026-12-07")
  assert.equal(noHealthPresets[1].disabled, true)
  assert.equal(noHealthPresets[2].disabled, true)
})
