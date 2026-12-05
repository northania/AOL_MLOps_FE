const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
]

const LONG_MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
]

const LONG_DAYS_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
]

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * Memecah string YYYY-MM-DD menjadi bagian kalender tanpa konversi zona waktu.
 * Mengembalikan null jika format atau tanggal kalender tidak valid.
 */
export function parseIsoDateParts(dateStr) {
  if (typeof dateStr !== "string") return null
  const match = ISO_DATE_PATTERN.exec(dateStr.trim())
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  // Validasi tanggal kalender memakai UTC agar tidak terpengaruh timezone lokal browser
  const utcCheck = new Date(Date.UTC(year, month - 1, day))
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return null
  }

  return { year, month, day }
}

/**
 * Mengecek apakah string adalah tanggal kalender YYYY-MM-DD yang valid.
 */
export function isValidIsoDate(dateStr) {
  return parseIsoDateParts(dateStr) !== null
}

/**
 * Membentuk string YYYY-MM-DD dari angka tahun, bulan (1-12), dan hari (1-31).
 */
export function formatIsoDateParts(year, month, day) {
  const y = String(year).padStart(4, "0")
  const m = String(month).padStart(2, "0")
  const d = String(day).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/**
 * Menambah atau mengurangi jumlah hari pada tanggal kalender YYYY-MM-DD
 * tanpa pergeseran zona waktu.
 */
export function addDaysToIsoDate(dateStr, days) {
  const parts = parseIsoDateParts(dateStr)
  if (!parts) return null

  const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  return formatIsoDateParts(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth() + 1,
    utcDate.getUTCDate()
  )
}

/**
 * Membandingkan dua tanggal YYYY-MM-DD secara leksikografis.
 * Mengembalikan -1 jika a < b, 0 jika sama, 1 jika a > b.
 */
export function compareIsoDates(a, b) {
  if (a === b) return 0
  return a < b ? -1 : 1
}

/**
 * Format ringkas Indonesia: "2026-02-18" -> "18 Feb 2026".
 */
export function formatShortIndonesianDate(dateStr) {
  const parts = parseIsoDateParts(dateStr)
  if (!parts) return "—"
  return `${parts.day} ${SHORT_MONTHS_ID[parts.month - 1]} ${parts.year}`
}

/**
 * Format hari dan bulan saja: "2026-01-11" -> "11 Jan".
 */
export function formatDayMonthIndonesian(dateStr) {
  const parts = parseIsoDateParts(dateStr)
  if (!parts) return "—"
  return `${parts.day} ${SHORT_MONTHS_ID[parts.month - 1]}`
}

/**
 * Format lengkap dengan nama hari Indonesia: "2026-02-19" -> "Kamis, 19 Februari 2026".
 */
export function formatLongIndonesianDate(dateStr) {
  const parts = parseIsoDateParts(dateStr)
  if (!parts) return "—"
  const utcDay = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()
  return `${LONG_DAYS_ID[utcDay]}, ${parts.day} ${LONG_MONTHS_ID[parts.month - 1]} ${parts.year}`
}

/**
 * Mem-parse input teks tanggal pengguna dalam format DD/MM/YYYY atau YYYY-MM-DD.
 * Mengembalikan string YYYY-MM-DD yang valid atau null jika tidak valid.
 */
export function parseFlexibleDateInput(raw) {
  if (typeof raw !== "string") return null
  const trimmed = raw.trim()
  if (!trimmed) return null

  if (ISO_DATE_PATTERN.test(trimmed)) {
    return isValidIsoDate(trimmed) ? trimmed : null
  }

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed)
  if (!dmyMatch) return null

  const day = Number(dmyMatch[1])
  const month = Number(dmyMatch[2])
  const year = Number(dmyMatch[3])
  const candidate = formatIsoDateParts(year, month, day)
  return isValidIsoDate(candidate) ? candidate : null
}

/**
 * Mengembalikan nama bulan dan tahun Indonesia, mis. "Januari 2026".
 */
export function getMonthYearLabelIndonesian(year, month) {
  if (month < 1 || month > 12) return "—"
  return `${LONG_MONTHS_ID[month - 1]} ${year}`
}

/**
 * Mengembalikan jumlah hari dalam bulan kalender (1-12) tanpa timezone lokal.
 */
export function getDaysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * Mengembalikan indeks hari dalam minggu berbasis Senin (0 = Senin, 6 = Minggu).
 */
export function getMondayBasedWeekday(year, month, day) {
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return (utcDay + 6) % 7
}

/**
 * Membatasi tanggal YYYY-MM-DD agar tetap berada di dalam [minDate, maxDate].
 */
export function clampIsoDate(dateStr, minDate, maxDate) {
  if (!isValidIsoDate(dateStr)) return minDate || maxDate || null
  if (minDate && compareIsoDates(dateStr, minDate) < 0) return minDate
  if (maxDate && compareIsoDates(dateStr, maxDate) > 0) return maxDate
  return dateStr
}

/**
 * Format input tanggal tampilan Indonesia: "2026-01-10" -> "10/01/2026".
 */
export function formatInputDisplayDate(dateStr) {
  const parts = parseIsoDateParts(dateStr)
  if (!parts) return "—"
  const d = String(parts.day).padStart(2, "0")
  const m = String(parts.month).padStart(2, "0")
  return `${d}/${m}/${parts.year}`
}

/**
 * Formatter konsentrasi PM2.5 dan galat MAE dalam µg/m³ (selalu 1 desimal sesuai kontrak).
 */
export function formatConcentration(value) {
  if (value === null || value === undefined || value === "") return "—"
  const num = Number(value)
  if (!Number.isFinite(num)) return "—"
  return num.toFixed(1)
}

/**
 * Formatter metrik evaluasi model di halaman Tentang Model (/models).
 * Mempertahankan 3 angka desimal sesuai kontrak backend.
 */
export function formatModelMetric(value, decimals = 3) {
  if (value === null || value === undefined || value === "") return "—"
  const num = Number(value)
  if (!Number.isFinite(num)) return "—"
  return num.toFixed(decimals)
}

/**
 * Formatter p-value uji KS pada tabel drift polutan.
 * Nilai sangat kecil (< 0.001, termasuk 0 akibat presisi float) ditampilkan
 * sebagai "< 0.001" agar tidak disalahpahami sebagai nol mutlak.
 */
export function formatPValue(value) {
  if (value === null || value === undefined || value === "") return "—"
  const num = Number(value)
  if (!Number.isFinite(num)) return "—"
  if (num < 0.001) return "< 0.001"
  return num.toFixed(3)
}

/**
 * Formatter rasio MAE terhadap MAE data uji (2 desimal, mis. 1.06).
 */
export function formatMaeRatio(value) {
  return formatModelMetric(value, 2)
}
