import { useEffect, useRef, useState } from "react"
import {
  AlertCircle,
  Check,
  Info,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react"
import { Pm25TrendChart } from "@/components/charts/Pm25TrendChart"
import { PageHeader } from "@/components/layout/PageHeader"
import { CalendarPopover } from "@/components/time-machine/CalendarPopover"
import { DatePresetsDialog } from "@/components/time-machine/DatePresetsDialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useHealth } from "@/hooks/useHealth"
import {
  addDaysToIsoDate,
  formatConcentration,
  formatInputDisplayDate,
  formatLongIndonesianDate,
  formatShortIndonesianDate,
  getYesterdayJakartaIsoDate,
  parseFlexibleDateInput,
} from "@/lib/formatters"
import { getContrastTextColor, ISPU_LEGEND } from "@/lib/ispu"
import { isDateWithinPredictRange } from "@/lib/timeMachine"
import { getPredict } from "@/services/api"
import { cn } from "@/lib/utils"

function getCategoryColor(category, explicitColor) {
  if (explicitColor) return explicitColor
  const match = ISPU_LEGEND.find(
    (item) => item.category.toLowerCase() === String(category || "").toLowerCase()
  )
  return match?.color || "#2563EB"
}

function CategoryBadge({ category, color }) {
  if (!category) return null
  const bgColor = getCategoryColor(category, color)
  const textColor = getContrastTextColor(bgColor, category)

  return (
    <Badge
      className="h-auto rounded-lg px-2.5 py-0.5 text-xs font-semibold"
      style={{ backgroundColor: bgColor, color: textColor }}
    >
      {category}
    </Badge>
  )
}

function CategoryMatchNote({ match }) {
  if (match === true) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Check className="size-3.5 shrink-0 text-[#16A34A]" aria-hidden="true" />
        Kategori prediksi sesuai aktual
      </span>
    )
  }

  if (match === false) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-amber-800">
        <X className="size-3.5 shrink-0 text-[#DC2626]" aria-hidden="true" />
        Kategori prediksi berbeda dari aktual
      </span>
    )
  }

  return (
    <span className="text-xs text-muted-foreground">
      Belum bisa dibandingkan
    </span>
  )
}

export function TimeMachinePage() {
  const { data: health, minPredictDate, loading: healthLoading } = useHealth()

  // Default tanggal acuan diisi kemarin berdasarkan Asia/Jakarta (target = hari ini WIB)
  // dan tidak ditimpa ulang saat /health selesai atau di-refetch.
  const [inputText, setInputText] = useState(() => {
    const yesterdayIso = getYesterdayJakartaIsoDate()
    return yesterdayIso ? formatInputDisplayDate(yesterdayIso) : ""
  })
  const [presetsOpen, setPresetsOpen] = useState(false)

  const [loading, setLoading] = useState(false)
  const [submittedDate, setSubmittedDate] = useState(null)
  const [lastResult, setLastResult] = useState(null)
  const [error, setError] = useState(null)

  const inputRef = useRef(null)
  const requestIdRef = useRef(0)
  const abortControllerRef = useRef(null)

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const parsedInputIso = parseFlexibleDateInput(inputText)
  const isErrorShowing = Boolean(error && !loading)
  const isInputWithinRange =
    parsedInputIso && minPredictDate && health?.data_until
      ? isDateWithinPredictRange(parsedInputIso, minPredictDate, health.data_until)
      : null

  const runPredict = async (isoDate) => {
    requestIdRef.current += 1
    const currentRequestId = requestIdRef.current

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setLoading(true)
    setError(null)
    setSubmittedDate(isoDate)

    try {
      const response = await getPredict({
        date: isoDate,
        signal: controller.signal,
      })

      if (controller.signal.aborted || currentRequestId !== requestIdRef.current) {
        return
      }

      setLastResult(response)
      setError(null)
      setLoading(false)
    } catch (err) {
      if (
        err?.name === "AbortError" ||
        controller.signal.aborted ||
        currentRequestId !== requestIdRef.current
      ) {
        return
      }

      const status = err?.status ?? 0
      let title = "Gagal mengambil prakiraan"
      if (status === 400) {
        title = "Tanggal di luar rentang data"
      } else if (status === 422) {
        title = "Format tanggal tidak valid"
      } else if (status === 0) {
        title = "Tidak dapat terhubung ke server"
      }

      setError({
        kind: status === 400 || status === 422 ? "validation" : "network",
        status,
        title,
        message:
          err?.message || "Terjadi kesalahan saat memanggil endpoint /predict.",
      })
      setLoading(false)
    }
  }

  const handleFormSubmit = (event) => {
    event.preventDefault()

    if (isErrorShowing && error?.kind === "validation") {
      inputRef.current?.focus()
      inputRef.current?.select()
      return
    }

    const candidateIso = parseFlexibleDateInput(inputText)
    if (!candidateIso) {
      requestIdRef.current += 1
      abortControllerRef.current?.abort()
      setLoading(false)
      setSubmittedDate(null)
      setError({
        kind: "validation",
        status: 422,
        title: "Format tanggal tidak valid",
        message: "Masukkan tanggal dengan format DD/MM/YYYY atau YYYY-MM-DD.",
      })
      return
    }

    runPredict(candidateIso)
  }

  const handleInputChange = (event) => {
    setInputText(event.target.value)
    if (error) {
      setError(null)
    }
  }

  const handleApplyExternalDate = (isoDate) => {
    setInputText(formatInputDisplayDate(isoDate))
    if (error) {
      setError(null)
    }
  }

  const submittedTargetDate = submittedDate
    ? addDaysToIsoDate(submittedDate, 1)
    : null

  const availableRangeText =
    minPredictDate && health?.data_until
      ? `${formatShortIndonesianDate(minPredictDate)}–${formatShortIndonesianDate(
        health.data_until
      )}`
      : "Memuat rentang data..."

  const hasResult = Boolean(lastResult)
  const isStaleResult = Boolean(hasResult && isErrorShowing)

  const hasActualValue =
    lastResult?.actual !== null && lastResult?.actual !== undefined
  const hasErrorValue =
    lastResult?.error !== null && lastResult?.error !== undefined

  const chartFooterText = hasResult
    ? hasActualValue
      ? `Prediksi ${formatConcentration(lastResult.pm25)} µg/m³ · Aktual ${formatConcentration(lastResult.actual)} µg/m³ · Selisih ${formatConcentration(lastResult.error)} µg/m³.`
      : `Prediksi ${formatConcentration(lastResult.pm25)} µg/m³ · Nilai aktual belum tersedia.`
    : null

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Time Machine"
        description="Bandingkan prakiraan pada tanggal lampau dengan hasil pengamatan."
        statusSubtitle="Sumber model atmosfer CAMS"
      />

      {/* Panel pemilih tanggal & penjelasan rentang */}
      <Card className="rounded-2xl border border-border py-5 ring-0 sm:py-6">
        <CardContent className="px-5 sm:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <form
              onSubmit={handleFormSubmit}
              noValidate
              className="lg:col-span-7"
            >
              <label
                htmlFor="time-machine-date-input"
                className="block text-sm font-semibold text-foreground"
              >
                Tanggal acuan
              </label>

              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                <div
                  className={cn(
                    "flex h-11 min-w-[200px] flex-1 items-center rounded-xl border bg-card pr-1.5 transition-colors sm:max-w-[230px] sm:flex-none",
                    isErrorShowing
                      ? "border-destructive ring-2 ring-destructive/20"
                      : "border-input focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30"
                  )}
                >
                  <Input
                    ref={inputRef}
                    id="time-machine-date-input"
                    type="text"
                    value={inputText}
                    onChange={handleInputChange}
                    placeholder="DD/MM/YYYY"
                    aria-invalid={isErrorShowing}
                    aria-describedby="time-machine-input-helper"
                    className="h-full border-0 bg-transparent px-3.5 text-sm font-medium text-foreground shadow-none focus-visible:ring-0"
                  />

                  <CalendarPopover
                    valueIso={parsedInputIso}
                    minDate={minPredictDate}
                    maxDate={health?.data_until}
                    onApplyDate={handleApplyExternalDate}
                    disabled={healthLoading && !health}
                  />
                </div>

                <Button
                  type="submit"
                  className="min-h-11 rounded-xl px-5 text-sm font-semibold"
                >
                  {loading ? (
                    <>
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                      Prediksi
                    </>
                  ) : isErrorShowing && error?.kind === "validation" ? (
                    "Perbaiki tanggal"
                  ) : (
                    "Prediksi"
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPresetsOpen(true)}
                  className="min-h-11 rounded-xl border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
                >
                  Pilihan cepat
                </Button>
              </div>

              <p
                id="time-machine-input-helper"
                aria-live="polite"
                className={cn(
                  "mt-2.5 text-xs",
                  isErrorShowing ? "text-destructive" : "text-primary"
                )}
              >
                {loading && submittedTargetDate ? (
                  `Memproses prakiraan untuk ${formatShortIndonesianDate(
                    submittedTargetDate
                  )}...`
                ) : isErrorShowing ? (
                  "Tanggal tidak dapat diproses. Ubah tanggal lalu tekan Prediksi."
                ) : isInputWithinRange === false && health?.data_until ? (
                  `Tanggal acuan ${formatShortIndonesianDate(
                    parsedInputIso
                  )} belum tersedia dalam rentang data (${availableRangeText}). Pilih tanggal dalam rentang tersebut sebelum menekan Prediksi.`
                ) : hasResult ? (
                  `Perkiraan data ${formatLongIndonesianDate(
                    lastResult.date
                  )} untuk prakiraan ${formatLongIndonesianDate(
                    lastResult.target_date
                  )}`
                ) : parsedInputIso ? (
                  `Acuan ${formatShortIndonesianDate(
                    parsedInputIso
                  )} untuk prakiraan ${formatShortIndonesianDate(
                    addDaysToIsoDate(parsedInputIso, 1)
                  )}`
                ) : (
                  "Format yang didukung: DD/MM/YYYY atau YYYY-MM-DD."
                )}
              </p>
            </form>

            <div className="lg:col-span-5">
              {isErrorShowing ? (
                <div role="alert" className="space-y-1.5">
                  <p className="text-sm font-bold text-destructive">
                    {error.title}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {error.message}
                    {minPredictDate && health?.data_until
                      ? ` Rentang valid: ${availableRangeText}.`
                      : ""}
                  </p>
                  {error.kind === "network" && submittedDate ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => runPredict(submittedDate)}
                      className="mt-2 min-h-9 gap-1.5"
                    >
                      <RefreshCw className="size-3.5" aria-hidden="true" />
                      Coba lagi
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-foreground">
                    Data tersedia: {availableRangeText}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {hasResult && !hasActualValue
                      ? "Prediksi berlaku untuk 1 hari setelah tanggal acuan. Nilai aktual belum tersedia karena tanggal target melewati batas data."
                      : "Model memprediksi kondisi satu hari setelah tanggal acuan (H+1) menggunakan data yang tersedia hingga tanggal acuan. Nilai aktual ditampilkan hanya sebagai pembanding hasil prediksi."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {isStaleResult ? (
        <Alert className="rounded-xl border-amber-300 bg-amber-50/90 px-4 py-3 text-amber-950">
          <AlertCircle className="size-4 text-amber-700" aria-hidden="true" />
          <AlertTitle className="text-xs font-bold text-amber-950">
            Menampilkan hasil sebelumnya (belum diperbarui)
          </AlertTitle>
          <AlertDescription className="text-xs text-amber-900">
            Permintaan terakhir gagal diproses. Kartu dan grafik di bawah masih
            menampilkan hasil untuk acuan{" "}
            <span className="font-semibold">
              {formatShortIndonesianDate(lastResult.date)}
            </span>{" "}
            (target{" "}
            <span className="font-semibold">
              {formatShortIndonesianDate(lastResult.target_date)}
            </span>
            ).
          </AlertDescription>
        </Alert>
      ) : null}

      {/* 3 Kartu Hasil Perbandingan */}
      <section
        aria-label="Hasil perbandingan prediksi dan aktual"
        aria-busy={loading}
        className="grid grid-cols-1 gap-5 md:grid-cols-3"
      >
        {/* Kartu 1: Prediksi */}
        <Card className="rounded-2xl border border-primary/70 py-5 ring-0">
          <CardContent className="flex h-full flex-col justify-between gap-4 px-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {loading && submittedTargetDate
                  ? `Prediksi: ${formatShortIndonesianDate(submittedTargetDate)}`
                  : hasResult
                    ? `Prediksi: ${formatShortIndonesianDate(lastResult.target_date)}`
                    : "Prediksi PM2.5"}
              </p>

              <div className="mt-3 flex items-baseline gap-2">
                {loading ? (
                  <span
                    className="text-4xl font-bold tracking-widest text-foreground"
                    aria-label="Memuat prediksi"
                  >
                    •••
                  </span>
                ) : hasResult ? (
                  <>
                    <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-[42px]">
                      {formatConcentration(lastResult.pm25)}
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">
                      µg/m³
                    </span>
                  </>
                ) : (
                  <span className="text-4xl font-bold text-foreground">—</span>
                )}
              </div>
            </div>

            <div className="flex min-h-6 items-center justify-between gap-2">
              {loading ? (
                <span className="text-xs text-muted-foreground">
                  Menghitung prediksi...
                </span>
              ) : hasResult ? (
                <>
                  <span className="text-xs text-muted-foreground">
                    Kategori prediksi
                  </span>
                  <CategoryBadge
                    category={lastResult.category}
                    color={lastResult.color}
                  />
                </>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Pilih tanggal lalu tekan Prediksi
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Kartu 2: Aktual */}
        <Card className="rounded-2xl border border-border py-5 ring-0">
          <CardContent className="flex h-full flex-col justify-between gap-4 px-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {loading && submittedTargetDate
                  ? `Aktual: ${formatShortIndonesianDate(submittedTargetDate)}`
                  : hasResult
                    ? `Aktual: ${formatShortIndonesianDate(lastResult.target_date)}`
                    : "Aktual PM2.5"}
              </p>

              <div className="mt-3 flex items-baseline gap-2">
                {loading ? (
                  <span
                    className="text-4xl font-bold tracking-widest text-foreground"
                    aria-label="Memuat data aktual"
                  >
                    •••
                  </span>
                ) : hasResult ? (
                  hasActualValue ? (
                    <>
                      <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-[42px]">
                        {formatConcentration(lastResult.actual)}
                      </span>
                      <span className="text-sm font-medium text-muted-foreground">
                        µg/m³
                      </span>
                    </>
                  ) : (
                    <span className="text-2xl font-bold text-foreground sm:text-3xl">
                      Belum tersedia
                    </span>
                  )
                ) : (
                  <span className="text-4xl font-bold text-foreground">—</span>
                )}
              </div>
            </div>

            <div className="flex min-h-6 items-center justify-between gap-2">
              {loading ? (
                <span className="text-xs text-muted-foreground">
                  Menghitung prediksi...
                </span>
              ) : hasResult ? (
                hasActualValue ? (
                  <>
                    <span className="text-xs text-muted-foreground">
                      Kategori aktual
                    </span>
                    <CategoryBadge category={lastResult.actual_category} />
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    Belum ada observasi untuk tanggal ini
                  </span>
                )
              ) : (
                <span className="text-xs text-muted-foreground">
                  Pilih tanggal lalu tekan Prediksi
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Kartu 3: Selisih absolut */}
        <Card className="rounded-2xl border border-border py-5 ring-0">
          <CardContent className="flex h-full flex-col justify-between gap-4 px-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Selisih absolut
              </p>

              <div className="mt-3 flex items-baseline gap-2">
                {loading ? (
                  <span
                    className="text-4xl font-bold tracking-widest text-foreground"
                    aria-label="Memuat selisih"
                  >
                    •••
                  </span>
                ) : hasResult ? (
                  hasErrorValue ? (
                    <>
                      <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-[42px]">
                        {formatConcentration(lastResult.error)}
                      </span>
                      <span className="text-sm font-medium text-muted-foreground">
                        µg/m³
                      </span>
                    </>
                  ) : (
                    <span className="text-4xl font-bold text-foreground">—</span>
                  )
                ) : (
                  <span className="text-4xl font-bold text-foreground">—</span>
                )}
              </div>
            </div>

            <div className="flex min-h-6 items-center gap-2">
              {loading ? (
                <span className="text-xs text-muted-foreground">
                  Menghitung prediksi...
                </span>
              ) : hasResult ? (
                hasActualValue ? (
                  <CategoryMatchNote match={lastResult.category_match} />
                ) : (
                  <span className="text-xs text-muted-foreground">
                    Selisih menunggu nilai aktual
                  </span>
                )
              ) : (
                <span className="text-xs text-muted-foreground">
                  Pilih tanggal lalu tekan Prediksi
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Grafik hanya tampil jika hasil masih sesuai */}
      {hasResult ? (
        !isStaleResult && (
          <Pm25TrendChart
            history={lastResult.history}
            targetDate={lastResult.target_date}
            forecastPm25={lastResult.pm25}
            forecastCategory={lastResult.category}
            actualTargetPm25={lastResult.actual}
            actualTargetCategory={lastResult.actual_category}
            title="Riwayat PM2.5 dan prakiraan H+1"
            actualSeriesLabel="Riwayat aktual"
            forecastSeriesLabel="Prediksi H+1"
            staleNotice={loading ? "Memperbarui grafik..." : null}
            footerText={chartFooterText}
          />
        )
      ) : (
        // Pertahankan kode state kosong yang sudah ada di sini
        <Card className="rounded-2xl border border-border py-5 ring-0 sm:py-6">
          <CardHeader className="px-5 sm:px-6">
            <CardTitle className="text-lg font-bold text-foreground">
              Riwayat PM2.5 dan prakiraan H+1
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Konsentrasi PM2.5 (µg/m³)
            </p>
          </CardHeader>
          <CardContent className="px-5 sm:px-6">
            <div className="flex h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-[#F8FCFE] px-4 text-center">
              <p className="text-sm font-medium text-foreground">
                {loading
                  ? "Memuat riwayat dan prakiraan..."
                  : "Belum ada data yang ditampilkan"}
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                {loading
                  ? "Mengambil data riwayat hingga tanggal acuan dan prakiraan H+1."
                  : "Pilih tanggal acuan lalu tekan Prediksi untuk melihat riwayat historis dan perbandingan dengan nilai aktual."}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Catatan penjelasan Time Machine */}
      <aside
        aria-label="Penjelasan Time Machine"
        className="flex items-start gap-2.5 rounded-xl border border-[#CBE7F2] bg-[#E8F6FA] px-4 py-3.5 text-xs leading-relaxed text-foreground"
      >
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <p className="font-bold">
            {hasResult && !hasActualValue
              ? "Mengapa aktual belum tersedia?"
              : "Bagaimana cara membacanya?"}
          </p>
          <p className="mt-0.5 text-muted-foreground">
            {hasResult && !hasActualValue
              ? "Tanggal target melewati tanggal terakhir dataset. Nilai aktual, selisih, dan kecocokan kategori belum dapat dihitung."
              : "Model hanya menggunakan data yang tersedia hingga tanggal pilihan. Nilai aktual dipakai sebagai pembanding, bukan sebagai masukan prediksi."}
          </p>
        </div>
      </aside>

      <DatePresetsDialog
        open={presetsOpen}
        onOpenChange={setPresetsOpen}
        minPredictDate={minPredictDate}
        dataUntil={health?.data_until}
        onSelectPreset={handleApplyExternalDate}
      />
    </div>
  )
}
