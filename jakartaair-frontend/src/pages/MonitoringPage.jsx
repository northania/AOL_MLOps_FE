import { useCallback, useEffect, useRef, useState } from "react"
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from "lucide-react"
import { PageHeader } from "@/components/layout/PageHeader"
import { ReloadModelDialog } from "@/components/monitoring/ReloadModelDialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useHealth } from "@/hooks/useHealth"
import {
  formatConcentration,
  formatMaeRatio,
  formatPValue,
  formatShortIndonesianDate,
} from "@/lib/formatters"
import { getMonitoring } from "@/services/api"
import { cn } from "@/lib/utils"

const POLLUTANT_LABELS = {
  pm2_5: "PM2.5",
  pm10: "PM10",
  carbon_monoxide: "CO",
  nitrogen_dioxide: "NO₂",
  ozone: "O₃",
}

function formatPollutantName(column) {
  return POLLUTANT_LABELS[column] || column
}

function MonitoringSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Memuat monitoring">
      <Skeleton className="h-20 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Card className="rounded-2xl border border-border p-5 ring-0">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-3 h-10 w-28" />
          <Skeleton className="mt-4 h-3 w-40" />
        </Card>
        <Card className="rounded-2xl border border-border p-5 ring-0">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-3 h-10 w-24" />
          <Skeleton className="mt-4 h-3 w-36" />
        </Card>
        <Card className="rounded-2xl border border-border p-5 ring-0">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-10 w-24" />
          <Skeleton className="mt-4 h-2 w-full" />
        </Card>
      </div>
      <Card className="rounded-2xl border border-border p-6 ring-0">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="mt-2 h-3.5 w-72" />
        <div className="mt-5 space-y-3">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </Card>
    </div>
  )
}

function formatThresholdValue(value) {
  if (value === null || value === undefined || value === "") return "—"
  const num = Number(value)
  if (!Number.isFinite(num)) return "—"
  return String(num).replace(".", ",")
}

function buildBannerTriggerSummary(data) {
  const driftShare = data?.drift_share
  const driftThreshold = data?.thresholds?.drift_share
  const maeRatio = data?.mae_ratio
  const maeThreshold = data?.thresholds?.mae_ratio

  const parts = []

  if (
    driftShare !== null &&
    driftShare !== undefined &&
    driftThreshold !== null &&
    driftThreshold !== undefined
  ) {
    const shareNum = Number(driftShare)
    const thresholdNum = Number(driftThreshold)
    if (Number.isFinite(shareNum) && Number.isFinite(thresholdNum)) {
      const sharePct = Math.round(shareNum * 100)
      const thresholdPct = Math.round(thresholdNum * 100)
      parts.push(
        shareNum > thresholdNum
          ? `Proporsi drift ${sharePct}% melampaui ambang ${thresholdPct}%.`
          : `Proporsi drift ${sharePct}% belum melampaui ambang ${thresholdPct}%.`
      )
    }
  }

  if (
    maeRatio !== null &&
    maeRatio !== undefined &&
    maeThreshold !== null &&
    maeThreshold !== undefined
  ) {
    const ratioNum = Number(maeRatio)
    const thresholdNum = Number(maeThreshold)
    if (Number.isFinite(ratioNum) && Number.isFinite(thresholdNum)) {
      const ratioText = formatMaeRatio(ratioNum).replace(".", ",")
      const thresholdText = formatThresholdValue(thresholdNum)
      parts.push(
        ratioNum > thresholdNum
          ? `Rasio MAE ${ratioText}× melampaui ambang ${thresholdText}×.`
          : `Rasio MAE ${ratioText}× belum melampaui ambang ${thresholdText}×.`
      )
    }
  }

  return parts.join(" ")
}

function StatusBanner({
  data,
  requestedSimulate,
  loading,
  onToggleSimulate,
}) {
  const isSimulatedData = Boolean(data?.simulated)
  const retrainNeeded = Boolean(data?.retrain_needed)
  const triggerSummary = buildBannerTriggerSummary(data)

  const bannerStyle = retrainNeeded
    ? "border-[#EAB308]/50 bg-[#FEF3C7] text-[#111827]"
    : "border-[#BCE3F0] bg-[#E3F4FA] text-foreground"

  return (
    <section
      aria-label="Status model dan kontrol simulasi"
      className={cn(
        "flex flex-col gap-4 rounded-2xl border px-5 py-4 transition-colors md:flex-row md:items-center md:justify-between",
        bannerStyle
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-white shadow-2xs",
            retrainNeeded ? "text-[#B45309]" : "text-primary"
          )}
        >
          {retrainNeeded ? (
            <AlertTriangle className="size-4" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4" aria-hidden="true" />
          )}
        </span>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold sm:text-base">
              {retrainNeeded ? "Latih ulang disarankan" : "Model stabil"}
            </h2>
            {isSimulatedData ? (
              <Badge className="rounded-md bg-[#111827] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
                SIMULASI
              </Badge>
            ) : null}
          </div>

          {triggerSummary ? (
            <p
              className={cn(
                "mt-0.5 text-xs leading-relaxed",
                retrainNeeded ? "text-[#422006]" : "text-muted-foreground"
              )}
            >
              {triggerSummary}
            </p>
          ) : null}

          {isSimulatedData ? (
            <p
              className={cn(
                "mt-1 text-xs leading-relaxed font-medium",
                retrainNeeded ? "text-[#422006]" : "text-foreground"
              )}
            >
              Simulasi hanya memengaruhi pemeriksaan drift; metrik MAE tetap
              dihitung dari data asli.
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 pt-3 md:justify-end md:border-t-0 md:pt-0">
        {loading ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            {requestedSimulate ? "Memuat simulasi..." : "Memuat normal..."}
          </span>
        ) : null}

        <label
          htmlFor="simulate-drift-switch"
          className="flex min-h-11 cursor-pointer items-center gap-3 select-none"
        >
          <span
            className={cn(
              "text-xs font-bold sm:text-sm",
              retrainNeeded ? "text-[#111827]" : "text-foreground"
            )}
          >
            Simulasikan Drift (Demo)
          </span>
          <Switch
            id="simulate-drift-switch"
            checked={requestedSimulate}
            onCheckedChange={onToggleSimulate}
            aria-label="Simulasikan Drift (Demo)"
          />
        </label>
      </div>
    </section>
  )
}

export function MonitoringPage() {
  const {
    data: health,
    refetch: refetchHealth,
  } = useHealth()

  const [requestedSimulate, setRequestedSimulate] = useState(false)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadDialogOpen, setReloadDialogOpen] = useState(false)

  const requestIdRef = useRef(0)
  const abortControllerRef = useRef(null)

  const executeFetchMonitoring = useCallback(async (simulateDrift) => {
    requestIdRef.current += 1
    const currentRequestId = requestIdRef.current

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setLoading(true)
    setError(null)

    try {
      const response = await getMonitoring({
        simulateDrift,
        signal: controller.signal,
      })

      if (
        controller.signal.aborted ||
        currentRequestId !== requestIdRef.current
      ) {
        return { ok: false, aborted: true }
      }

      setData(response)
      setError(null)
      setLoading(false)
      return { ok: true, data: response }
    } catch (err) {
      if (
        err?.name === "AbortError" ||
        controller.signal.aborted ||
        currentRequestId !== requestIdRef.current
      ) {
        return { ok: false, aborted: true }
      }

      setError({
        message:
          err?.message ||
          "Terjadi kesalahan saat menghubungi endpoint /monitoring.",
        requestedSimulate: simulateDrift,
      })
      setLoading(false)
      return { ok: false, error: err }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    requestIdRef.current += 1
    const currentRequestId = requestIdRef.current

    getMonitoring({ simulateDrift: false, signal: controller.signal })
      .then((response) => {
        if (
          controller.signal.aborted ||
          currentRequestId !== requestIdRef.current
        ) {
          return
        }
        setData(response)
        setError(null)
        setLoading(false)
      })
      .catch((err) => {
        if (
          err?.name === "AbortError" ||
          controller.signal.aborted ||
          currentRequestId !== requestIdRef.current
        ) {
          return
        }
        setError({
          message:
            err?.message ||
            "Terjadi kesalahan saat menghubungi endpoint /monitoring.",
          requestedSimulate: false,
        })
        setLoading(false)
      })

    return () => {
      controller.abort()
      abortControllerRef.current?.abort()
    }
  }, [])

  const handleToggleSimulate = (nextChecked) => {
    setRequestedSimulate(nextChecked)
    executeFetchMonitoring(nextChecked)
  }

  const handleRetryMonitoring = () => {
    executeFetchMonitoring(requestedSimulate)
  }

  const handleReloadCompleted = useCallback(
    async ({ onlyFailed = false, previousStatus = null } = {}) => {
      const needHealth = !onlyFailed || !previousStatus?.healthOk
      const needMonitoring = !onlyFailed || !previousStatus?.monitoringOk

      const [healthRes, monitoringRes] = await Promise.all([
        needHealth
          ? refetchHealth()
          : Promise.resolve({ ok: true, data: health }),
        needMonitoring
          ? executeFetchMonitoring(requestedSimulate)
          : Promise.resolve({ ok: true, data }),
      ])

      return {
        healthOk: Boolean(healthRes?.ok),
        monitoringOk: Boolean(monitoringRes?.ok),
        healthError: healthRes?.error || null,
        monitoringError: monitoringRes?.error || null,
        updatedModelName: healthRes?.data?.model || health?.model || null,
      }
    },
    [refetchHealth, executeFetchMonitoring, requestedSimulate, health, data]
  )

  const trainedSubtitle = health?.trained_until
    ? `Pelatihan terakhir: ${formatShortIndonesianDate(health.trained_until)}`
    : undefined

  const driftRows = Array.isArray(data?.drift) ? data.drift : []
  const driftedCount = driftRows.filter((row) => Boolean(row.drifted)).length
  const driftSharePercent =
    data?.drift_share !== null && data?.drift_share !== undefined
      ? Math.round(Number(data.drift_share) * 100)
      : null
  const thresholdDriftPercent =
    data?.thresholds?.drift_share !== null &&
    data?.thresholds?.drift_share !== undefined
      ? Math.round(Number(data.thresholds.drift_share) * 100)
      : null
  const thresholdMaeRatio = data?.thresholds?.mae_ratio

  // Hitung lebar visual bar Rasio MAE dan cek apakah rasio MAE melampaui ambangnya sendiri
  const ratioValue = Number(data?.mae_ratio)
  const ratioThresholdNum = Number(thresholdMaeRatio)
  const isMaeRatioExceeded =
    Number.isFinite(ratioValue) &&
    Number.isFinite(ratioThresholdNum) &&
    ratioValue > ratioThresholdNum
  const barMax = Number.isFinite(ratioThresholdNum)
    ? Math.max(2, ratioThresholdNum * 1.6, Number.isFinite(ratioValue) ? ratioValue * 1.1 : 2)
    : 2
  const ratioFillPercent = Number.isFinite(ratioValue)
    ? Math.min(100, Math.max(0, (ratioValue / barMax) * 100))
    : 0
  const thresholdTickPercent = Number.isFinite(ratioThresholdNum)
    ? Math.min(98, Math.max(2, (ratioThresholdNum / barMax) * 100))
    : 65

  const isModeMismatchAfterError = Boolean(
    error && data && error.requestedSimulate !== Boolean(data.simulated)
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Monitoring model"
        description="Lihat galat prediksi dan perubahan pola data polutan."
        statusSubtitle={trainedSubtitle}
      />

      {loading && !data ? (
        <MonitoringSkeleton />
      ) : null}

      {error ? (
        <Alert variant="destructive" className="border-destructive/30 bg-card p-4">
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertTitle>
            {error.requestedSimulate
              ? "Gagal memuat monitoring mode simulasi"
              : "Gagal memuat data monitoring"}
          </AlertTitle>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {error.message}
              {isModeMismatchAfterError
                ? data?.simulated
                  ? " Data di bawah masih menampilkan hasil SIMULASI sebelumnya (belum diperbarui)."
                  : " Data di bawah masih menampilkan hasil mode normal sebelumnya (belum diperbarui)."
                : ""}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRetryMonitoring}
              className="min-h-9 w-fit shrink-0 gap-1.5"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {data ? (
        <>
          <StatusBanner
            data={data}
            requestedSimulate={requestedSimulate}
            loading={loading}
            onToggleSimulate={handleToggleSimulate}
          />

          {/* 3 Kartu Metrik MAE */}
          <section
            aria-label="Ringkasan metrik galat prediksi"
            aria-busy={loading}
            className="grid grid-cols-1 gap-5 md:grid-cols-3"
          >
            <Card className="rounded-2xl border border-border py-5 ring-0">
              <CardContent className="flex h-full flex-col justify-between gap-3 px-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    MAE {data.window_days ?? "—"} hari terakhir
                  </p>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-[42px]">
                      {formatConcentration(data.recent_mae)}
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">
                      µg/m³
                    </span>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  Pemeriksaan per {formatShortIndonesianDate(data.checked_at)}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-border py-5 ring-0">
              <CardContent className="flex h-full flex-col justify-between gap-3 px-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    MAE pada data uji
                  </p>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-[42px]">
                      {formatConcentration(data.test_mae)}
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">
                      µg/m³
                    </span>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  {health?.trained_until
                    ? `Model dilatih hingga ${formatShortIndonesianDate(
                        health.trained_until
                      )}`
                    : "Acuan evaluasi model aktif"}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-border py-5 ring-0">
              <CardContent className="flex h-full flex-col justify-between gap-3 px-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Rasio MAE
                  </p>
                  <div className="mt-2.5 flex items-baseline gap-1.5">
                    <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-[42px]">
                      {formatMaeRatio(data.mae_ratio)}
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">
                      ×
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div
                    className="relative h-2 w-full rounded-full bg-[#E8F1F6]"
                    role="img"
                    aria-label={`Rasio MAE ${formatMaeRatio(
                      data.mae_ratio
                    )} terhadap ambang batas ${thresholdMaeRatio ?? "—"}`}
                  >
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        isMaeRatioExceeded ? "bg-[#EAB308]" : "bg-primary"
                      )}
                      style={{ width: `${ratioFillPercent}%` }}
                    />
                    {Number.isFinite(ratioThresholdNum) ? (
                      <span
                        className="absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 bg-foreground"
                        style={{ left: `${thresholdTickPercent}%` }}
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Ambang saran latih ulang: &gt;{" "}
                    {thresholdMaeRatio !== null && thresholdMaeRatio !== undefined
                      ? `${formatThresholdValue(thresholdMaeRatio)}×`
                      : "—"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* Tabel Drift 5 Polutan */}
          <Card className="rounded-2xl border border-border py-5 ring-0 sm:py-6">
            <CardHeader className="flex flex-col gap-2 px-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-lg font-bold text-foreground">
                    Data drift per polutan
                  </CardTitle>
                  {data.simulated ? (
                    <Badge className="rounded-md bg-[#111827] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                      SIMULASI
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Uji KS jendela {data.window_days ?? 30} hari terhadap periode
                  acuan. Diperiksa per{" "}
                  {formatShortIndonesianDate(data.checked_at)}.
                </p>
              </div>

              <p className="text-xs font-medium text-muted-foreground sm:text-right">
                {driftedCount} dari {driftRows.length} polutan mengalami drift
                {driftSharePercent !== null ? ` (${driftSharePercent}%)` : ""}
                {data.simulated ? " · SIMULASI" : ""}
              </p>
            </CardHeader>

            <CardContent className="px-5 sm:px-6">
              <div className="overflow-hidden rounded-xl border border-border">
                <Table>
                  <TableHeader className="bg-[#F5FAFC]">
                    <TableRow className="hover:bg-[#F5FAFC]">
                      <TableHead className="px-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Polutan
                      </TableHead>
                      <TableHead className="px-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        p-value
                      </TableHead>
                      <TableHead className="px-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Status drift
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {driftRows.map((row) => {
                      const isDrifted = Boolean(row.drifted)
                      const pNum = Number(row.p_value)
                      const exactTitle = Number.isFinite(pNum)
                        ? `Nilai persis p-value: ${pNum}`
                        : undefined

                      return (
                        <TableRow key={row.column}>
                          <TableCell className="px-4 py-3 font-medium text-foreground">
                            {formatPollutantName(row.column)}
                          </TableCell>
                          <TableCell
                            title={exactTitle}
                            className="px-4 py-3 font-semibold text-foreground tabular-nums"
                          >
                            {formatPValue(row.p_value)}
                          </TableCell>
                          <TableCell className="px-4 py-3">
                            <span className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
                              <span
                                className={cn(
                                  "size-2 shrink-0 rounded-full",
                                  isDrifted ? "bg-[#EAB308]" : "bg-[#16A34A]"
                                )}
                                aria-hidden="true"
                              />
                              {isDrifted ? "Drift" : "Stabil"}
                            </span>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                Latih ulang disarankan jika proporsi drift melebihi{" "}
                {thresholdDriftPercent !== null
                  ? `${thresholdDriftPercent}%`
                  : "—"}{" "}
                atau rasio MAE melebihi{" "}
                {thresholdMaeRatio !== null && thresholdMaeRatio !== undefined
                  ? `${formatThresholdValue(thresholdMaeRatio)}×`
                  : "—"}
                .
              </p>
            </CardContent>
          </Card>
        </>
      ) : null}

      {/* Panel admin untuk POST /reload */}
      <Card className="rounded-2xl border border-border py-5 ring-0">
        <CardContent className="flex flex-col gap-4 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-sm font-bold text-foreground sm:text-base">
              Panel admin
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Muat ulang berkas model dan dataset terbaru yang sudah tersimpan
              di server tanpa restart. Tindakan ini tidak melatih ulang model.
            </p>
          </div>

          <Button
            type="button"
            onClick={() => setReloadDialogOpen(true)}
            className="min-h-11 w-full shrink-0 rounded-xl px-5 font-semibold sm:w-auto"
          >
            Reload Model
          </Button>
        </CardContent>
      </Card>

      <ReloadModelDialog
        open={reloadDialogOpen}
        onOpenChange={setReloadDialogOpen}
        modelName={health?.model}
        onReloadCompleted={handleReloadCompleted}
      />
    </div>
  )
}
