import { useCallback, useEffect, useRef, useState } from "react"
import {
  AlertCircle,
  AlertTriangle,
  Info,
  MapPin,
  Minus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react"
import { Pm25TrendChart } from "@/components/charts/Pm25TrendChart"
import { IspuLegendCard } from "@/components/forecast/IspuLegendCard"
import { IspuScaleBar } from "@/components/forecast/IspuScaleBar"
import { PageHeader } from "@/components/layout/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useHealth } from "@/hooks/useHealth"
import {
  classifyForecastTarget,
  formatConcentration,
  formatJakartaDateTime,
  formatLongIndonesianDate,
  formatShortIndonesianDate,
  getTodayJakartaIsoDate,
} from "@/lib/formatters"
import { getContrastTextColor } from "@/lib/ispu"
import { getPredict } from "@/services/api"

function ForecastComparison({ todayPm25, predictedPm25 }) {
  const hasToday =
    todayPm25 !== null &&
    todayPm25 !== undefined &&
    Number.isFinite(Number(todayPm25))
  const hasPredicted =
    predictedPm25 !== null &&
    predictedPm25 !== undefined &&
    Number.isFinite(Number(predictedPm25))

  if (!hasToday || !hasPredicted) {
    return (
      <span className="text-xs text-muted-foreground">
        Perbandingan belum tersedia
      </span>
    )
  }

  const diff = Number(predictedPm25) - Number(todayPm25)
  const formattedDiff = formatConcentration(Math.abs(diff))

  if (formattedDiff === "0.0") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
        <Minus className="size-3.5 shrink-0" aria-hidden="true" />
        Sama seperti tanggal acuan
      </span>
    )
  }

  if (diff > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
        <TrendingUp className="size-3.5 shrink-0" aria-hidden="true" />
        Naik {formattedDiff} µg/m³ dari tanggal acuan
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
      <TrendingDown className="size-3.5 shrink-0" aria-hidden="true" />
      Turun {formattedDiff} µg/m³ dari tanggal acuan
    </span>
  )
}

function getPageDescription(predict, targetInfo) {
  if (!predict || !targetInfo) {
    return "Lihat prakiraan PM2.5 harian Jakarta sebelum beraktivitas di luar."
  }

  switch (targetInfo.kind) {
    case "today":
      return "Lihat prakiraan PM2.5 hari ini sebelum beraktivitas di luar."
    case "tomorrow":
      return "Lihat prakiraan PM2.5 besok sebelum beraktivitas di luar."
    case "past":
      return `Menampilkan prakiraan PM2.5 historis untuk ${formatShortIndonesianDate(
        predict.target_date
      )} (belum diperbarui ke tanggal sekarang).`
    case "future":
      return `Lihat prakiraan PM2.5 untuk ${formatShortIndonesianDate(
        predict.target_date
      )} sebelum beraktivitas di luar.`
    default:
      return "Lihat prakiraan PM2.5 harian Jakarta sebelum beraktivitas di luar."
  }
}

function ForecastSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Memuat prakiraan">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="rounded-2xl border border-border p-6 ring-0 lg:col-span-8">
          <div className="flex flex-col gap-6 md:flex-row md:justify-between">
            <div className="space-y-3">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-14 w-36" />
              <Skeleton className="h-6 w-20 rounded-lg" />
            </div>
            <Skeleton className="h-32 w-full rounded-xl md:w-72" />
          </div>
          <Skeleton className="mt-8 h-3 w-full" />
        </Card>

        <div className="flex flex-col gap-5 lg:col-span-4">
          <Card className="rounded-2xl border border-border p-5 ring-0">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-3 h-10 w-32" />
          </Card>
          <Card className="rounded-2xl border border-border p-5 ring-0">
            <Skeleton className="h-4 w-36" />
            <div className="mt-4 space-y-2.5">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-full" />
            </div>
          </Card>
        </div>
      </div>

      <Card className="rounded-2xl border border-border p-6 ring-0">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="mt-2 h-3.5 w-40" />
        <Skeleton className="mt-6 h-[220px] w-full rounded-xl" />
      </Card>
    </div>
  )
}

export function ForecastPage() {
  // Mengonsumsi status health bersama agar /health tidak dipanggil ulang di halaman ini
  const { data: health } = useHealth()

  const [predict, setPredict] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const manualControllerRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    getPredict({ signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return
        setPredict(response)
        setError(null)
        setLoading(false)
      })
      .catch((err) => {
        if (err?.name === "AbortError" || controller.signal.aborted) return
        setError(err)
        setLoading(false)
      })

    return () => {
      controller.abort()
      manualControllerRef.current?.abort()
    }
  }, [])

  const retry = useCallback(async () => {
    manualControllerRef.current?.abort()
    const controller = new AbortController()
    manualControllerRef.current = controller

    setLoading(true)
    setError(null)

    try {
      const response = await getPredict({ signal: controller.signal })
      if (controller.signal.aborted) return
      setPredict(response)
      setLoading(false)
    } catch (err) {
      if (err?.name === "AbortError" || controller.signal.aborted) return
      setError(err)
      setLoading(false)
    }
  }, [])

  const todayJakartaIso = getTodayJakartaIsoDate()
  const targetInfo = predict
    ? classifyForecastTarget(predict.target_date, todayJakartaIso)
    : null

  const categoryColor = predict?.color || "#2563EB"
  const categoryTextColor = getContrastTextColor(categoryColor, predict?.category)

  const dataUpdatedText = formatJakartaDateTime(health?.data_updated_at)
  const predictionIssuedText = formatJakartaDateTime(
    predict?.prediction_issued_at || health?.prediction_issued_at
  )
  const historyCount = Array.isArray(predict?.history)
    ? predict.history.length
    : 0

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Prakiraan kualitas udara"
        description={getPageDescription(predict, targetInfo)}
      />

      {loading && !predict ? (
        <ForecastSkeleton />
      ) : error ? (
        <Alert variant="destructive" className="border-destructive/30 bg-card p-4">
          <AlertCircle className="size-4" />
          <AlertTitle>Gagal memuat prakiraan PM2.5</AlertTitle>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {error.message ||
                "Terjadi kesalahan saat mengambil data dari endpoint /predict."}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={retry}
              className="min-h-9 w-fit shrink-0 gap-1.5"
            >
              <RefreshCw className="size-3.5" />
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      ) : predict && targetInfo ? (
        <>
          {targetInfo.isOutdated ? (
            <Alert className="rounded-xl border-amber-300 bg-amber-50/90 px-4 py-3 text-amber-950">
              <AlertTriangle
                className="size-4 text-amber-700"
                aria-hidden="true"
              />
              <AlertTitle className="text-xs font-bold text-amber-950">
                Prakiraan belum diperbarui
              </AlertTitle>
              <AlertDescription className="text-xs text-amber-900">
                Target prakiraan (
                {formatShortIndonesianDate(predict.target_date)}) sudah lewat
                dibanding tanggal hari ini di Asia/Jakarta (
                {formatShortIndonesianDate(todayJakartaIso)}). Nilai berikut
                bukan prakiraan untuk hari ini atau besok.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Kartu utama prakiraan PM2.5 untuk target_date */}
            <Card className="rounded-2xl border border-border py-5 ring-0 sm:py-6 lg:col-span-8">
              <CardContent className="px-5 sm:px-6">
                <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-primary uppercase">
                      <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                      JAKARTA / {targetInfo.label.toUpperCase()}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-foreground">
                        {targetInfo.cardHeading}
                      </h2>
                      {targetInfo.isOutdated ? (
                        <Badge
                          variant="outline"
                          className="border-amber-300 bg-amber-50 text-amber-900"
                        >
                          Belum diperbarui
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {formatLongIndonesianDate(predict.target_date)}
                    </p>

                    <div className="mt-3 flex items-baseline gap-2.5">
                      <span className="text-5xl font-bold tracking-tight text-foreground tabular-nums sm:text-[54px]">
                        {formatConcentration(predict.pm25)}
                      </span>
                      <span className="text-lg font-medium text-muted-foreground">
                        µg/m³
                      </span>
                    </div>

                    {predict.category ? (
                      <div className="mt-3">
                        <Badge
                          className="h-auto rounded-lg px-3 py-1 text-xs font-semibold"
                          style={{
                            backgroundColor: categoryColor,
                            color: categoryTextColor,
                          }}
                        >
                          {predict.category}
                        </Badge>
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-border bg-[#F7FBFD] p-4 sm:p-5 md:max-w-[320px] lg:max-w-[330px]">
                    <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Info
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      Saran beraktivitas di luar
                    </p>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {predict.advice || "Saran aktivitas belum tersedia."}
                    </p>
                  </div>
                </div>

                <IspuScaleBar category={predict.category} />

                {dataUpdatedText || predictionIssuedText ? (
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                    {predictionIssuedText ? (
                      <span>Prakiraan terbit: {predictionIssuedText}</span>
                    ) : null}
                    {dataUpdatedText ? (
                      <span>Data CAMS diperbarui: {dataUpdatedText}</span>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {/* Kolom kanan: PM2.5 tanggal acuan + Legenda ISPU */}
            <div className="flex flex-col gap-5 lg:col-span-4">
              <Card className="rounded-2xl border border-border py-5 ring-0">
                <CardContent className="px-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    PM2.5 tanggal acuan
                    {predict.date
                      ? ` (${formatShortIndonesianDate(predict.date)})`
                      : ""}
                  </p>

                  <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums sm:text-4xl">
                        {formatConcentration(predict.today_pm25)}
                      </span>
                      <span className="text-sm font-medium text-muted-foreground">
                        µg/m³
                      </span>
                    </div>

                    <ForecastComparison
                      todayPm25={predict.today_pm25}
                      predictedPm25={predict.pm25}
                    />
                  </div>
                </CardContent>
              </Card>

              <IspuLegendCard />
            </div>
          </div>

          <Pm25TrendChart
            history={predict.history}
            targetDate={predict.target_date}
            forecastPm25={predict.pm25}
            forecastCategory={predict.category}
            title={
              historyCount > 0
                ? `Riwayat ${historyCount} hari dan prakiraan target`
                : "Riwayat dan prakiraan target"
            }
          />

          {/* Disclaimer wajib: sumber model atmosfer CAMS, bukan pengukuran langsung */}
          <aside
            aria-label="Catatan dan batasan data prakiraan"
            className="flex items-start gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-xs leading-relaxed text-muted-foreground"
          >
            <Info
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <p>
              <span className="font-semibold text-foreground">Catatan:</span>{" "}
              Data berasal dari model atmosfer CAMS melalui Open-Meteo (bukan
              pengukuran langsung di lapangan), menggunakan satu titik koordinat
              untuk seluruh Jakarta, dan informasi ini bukan saran medis.
            </p>
          </aside>
        </>
      ) : null}
    </div>
  )
}
