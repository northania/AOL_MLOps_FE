import {
  addDaysToIsoDate,
  compareIsoDates,
  formatShortIndonesianDate,
  getTodayJakartaIsoDate,
  getYesterdayJakartaIsoDate,
  isValidIsoDate,
} from "./formatters.js"

/**
 * Mengecek apakah tanggal acuan berada di dalam rentang [minPredictDate, dataUntil].
 */
export function isDateWithinPredictRange(isoDate, minPredictDate, dataUntil) {
  if (!isValidIsoDate(isoDate)) return null
  if (!isValidIsoDate(minPredictDate) || !isValidIsoDate(dataUntil)) return null
  return (
    compareIsoDates(isoDate, minPredictDate) >= 0 &&
    compareIsoDates(isoDate, dataUntil) <= 0
  )
}

/**
 * Membangun tepat tiga Pilihan cepat Time Machine secara dinamis:
 * A. Prediksi hari ini (acuan = kemarin WIB -> target = hari ini WIB)
 * B. Tanggal historis dalam rentang (data_until - 1 hari jika >= minPredictDate)
 * C. Tanggal di luar rentang (minPredictDate - 1 hari)
 */
export function buildTimeMachinePresets({
  todayIso = getTodayJakartaIsoDate(),
  yesterdayIso = todayIso ? addDaysToIsoDate(todayIso, -1) : getYesterdayJakartaIsoDate(),
  minPredictDate = null,
  dataUntil = null,
} = {}) {
  const hasRange =
    isValidIsoDate(minPredictDate) &&
    isValidIsoDate(dataUntil) &&
    compareIsoDates(minPredictDate, dataUntil) <= 0

  // A. Prediksi hari ini (acuan kemarin WIB -> target hari ini WIB)
  const yesterdayInRange =
    hasRange && isValidIsoDate(yesterdayIso)
      ? isDateWithinPredictRange(yesterdayIso, minPredictDate, dataUntil)
      : null

  let todayBadge = null
  let todayDescription =
    "Mengisi tanggal acuan kemarin WIB untuk target hari ini (rentang dataset belum tersedia)."

  if (hasRange && isValidIsoDate(yesterdayIso)) {
    if (yesterdayInRange === false) {
      todayBadge = "Belum tersedia dalam rentang"
      todayDescription =
        compareIsoDates(yesterdayIso, dataUntil) > 0
          ? `Tanggal acuan ${formatShortIndonesianDate(
            yesterdayIso
          )} belum tersedia; dataset baru sampai ${formatShortIndonesianDate(
            dataUntil
          )}.`
          : `Tanggal acuan berada sebelum batas minimum dataset (${formatShortIndonesianDate(
            minPredictDate
          )}).`
    } else {
      todayDescription =
        yesterdayIso === dataUntil
          ? `Tanggal acuan berada di batas akhir dataset (${formatShortIndonesianDate(
            dataUntil
          )}); nilai aktual pembanding belum tersedia.`
          : `Tanggal acuan berada di dalam rentang dataset (${formatShortIndonesianDate(
            minPredictDate
          )}–${formatShortIndonesianDate(dataUntil)}).`
    }
  }

  const predictTodayPreset = {
    id: "predict-today",
    isoDate: yesterdayIso,
    title: "Prediksi hari ini",
    datePairLabel:
      isValidIsoDate(yesterdayIso) && isValidIsoDate(todayIso)
        ? `Acuan ${formatShortIndonesianDate(
          yesterdayIso
        )} → target ${formatShortIndonesianDate(todayIso)}`
        : null,
    badge: todayBadge,
    description: todayDescription,
    disabled: !isValidIsoDate(yesterdayIso),
  }

  // B. Tanggal historis: 15 Desember 2025
  const chosenIso = "2025-12-15"
  const targetIso = addDaysToIsoDate(chosenIso, 1)

  const isPresetAvailable =
    hasRange &&
    compareIsoDates(chosenIso, minPredictDate) >= 0 &&
    compareIsoDates(chosenIso, dataUntil) <= 0

  const inRangePreset = {
    id: "in-range",
    isoDate: isPresetAvailable ? chosenIso : null,
    title: "Tanggal historis dalam rentang",
    datePairLabel: `Acuan ${formatShortIndonesianDate(
      chosenIso
    )} → target ${formatShortIndonesianDate(targetIso)}`,
    badge: null,
    description: isPresetAvailable
      ? "Bandingkan prediksi dengan nilai pembanding pada tanggal historis."
      : "Tanggal contoh belum tersedia dalam rentang dataset.",
    disabled: !isPresetAvailable,
  }

  // C. Tanggal di luar rentang (minPredictDate - 1 hari)
  let outOfRangePreset
  if (!isValidIsoDate(minPredictDate)) {
    outOfRangePreset = {
      id: "out-of-range",
      isoDate: null,
      title: "Tanggal di luar rentang",
      datePairLabel: null,
      badge: null,
      description:
        "Tidak tersedia karena batas minimum /health belum dimuat.",
      disabled: true,
    }
  } else {
    const outIso = addDaysToIsoDate(minPredictDate, -1)
    const targetIso = addDaysToIsoDate(outIso, 1)
    outOfRangePreset = {
      id: "out-of-range",
      isoDate: outIso,
      title: "Tanggal di luar rentang",
      datePairLabel: `Acuan ${formatShortIndonesianDate(
        outIso
      )} → target ${formatShortIndonesianDate(targetIso)}`,
      badge: null,
      description: `Coba validasi tanggal sebelum batas minimum dataset (${formatShortIndonesianDate(
        minPredictDate
      )}).`,
      disabled: false,
    }
  }

  return [predictTodayPreset, inRangePreset, outOfRangePreset]
}
