import { useCallback, useEffect, useRef, useState } from "react"
import { AlertCircle, RefreshCw } from "lucide-react"
import { MetricGuideDialog } from "@/components/about/MetricGuideDialog"
import { ModelMaeChart } from "@/components/charts/ModelMaeChart"
import { PageHeader } from "@/components/layout/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useHealth } from "@/hooks/useHealth"
import { formatModelMetric, formatShortIndonesianDate } from "@/lib/formatters"
import { getModels } from "@/services/api"
import { cn } from "@/lib/utils"

const PIPELINE_STEPS = [
  "Kumpulkan data atmosfer Jakarta.",
  "Bersihkan dan periksa kelengkapan data.",
  "Siapkan variabel fitur yang digunakan model.",
  "Model aktif memperkirakan konsentrasi PM2.5 untuk hari target berikutnya (H+1).",
  "Terjemahkan hasil prediksi ke kategori ISPU dan saran aktivitas.",
]

const USAGE_LIMITATIONS = [
  {
    text: "Data berasal dari model atmosfer CAMS melalui Open-Meteo, bukan pengukuran langsung di lapangan.",
    emphasis: false,
  },
  {
    text: "Satu titik koordinat digunakan untuk merepresentasikan seluruh Jakarta.",
    emphasis: false,
  },
  {
    text: "Prakiraan hanya berlaku untuk satu hari target ke depan dari tanggal acuan.",
    emphasis: false,
  },
  {
    text: "Data diperbarui berkala mengikuti ketersediaan model atmosfer CAMS.",
    emphasis: false,
  },
  {
    text: "Hasil estimasi prakiraan dapat berbeda dari kondisi aktual di lapangan.",
    emphasis: false,
  },
  {
    text: "Informasi ini bukan saran medis.",
    emphasis: true,
  },
]

function ModelsLoadingSkeleton() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-busy="true"
      aria-label="Memuat perbandingan model"
    >
      <Card className="rounded-2xl border border-border p-6 ring-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-72" />
          </div>
          <Skeleton className="h-8 w-44" />
        </div>
        <div className="mt-5 space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </Card>

      <Card className="rounded-2xl border border-border p-6 ring-0">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="mt-2 h-3.5 w-64" />
        <Skeleton className="mt-5 h-44 w-full rounded-xl" />
      </Card>
    </div>
  )
}

export function AboutModelPage() {
  const { data: health } = useHealth()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const manualControllerRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    getModels({ signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return
        setData(response)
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
      const response = await getModels({ signal: controller.signal })
      if (controller.signal.aborted) return
      setData(response)
      setLoading(false)
    } catch (err) {
      if (err?.name === "AbortError" || controller.signal.aborted) return
      setError(err)
      setLoading(false)
    }
  }, [])

  const modelsList = Array.isArray(data?.models) ? data.models : []
  const servedModel = data?.served || null
  const testDaysLabel =
    data?.test_days !== null && data?.test_days !== undefined
      ? `Uji ${data.test_days} hari.`
      : "Evaluasi pengujian."

  const activeHealthModel = health?.model || servedModel

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tentang model dan data"
        description="Cara model membuat prakiraan, hasil pengujian, dan batas penggunaan."
        statusSubtitle="Sumber model atmosfer CAMS"
      />

      {loading && !data ? (
        <ModelsLoadingSkeleton />
      ) : error ? (
        <Alert variant="destructive" className="border-destructive/30 bg-card p-4">
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertTitle>Gagal memuat data perbandingan model</AlertTitle>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {error.message ||
                "Terjadi kesalahan saat menghubungi endpoint /models."}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={retry}
              className="min-h-9 w-fit shrink-0 gap-1.5"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      ) : data ? (
        <>
          {/* Tabel perbandingan model */}
          <Card className="rounded-2xl border border-border py-5 ring-0 sm:py-6">
            <CardHeader className="flex flex-col gap-3 px-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
              <div>
                <CardTitle className="text-lg font-bold text-foreground">
                  Perbandingan model
                </CardTitle>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {testDaysLabel} MAE dan RMSE yang lebih rendah berarti galat
                  lebih kecil; Spearman menunjukkan korelasi peringkat (bukan
                  persentase akurasi).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                <span className="text-[11px] font-bold tracking-wider text-primary uppercase">
                  MODEL AKTIF: {servedModel || "—"}
                </span>
                <MetricGuideDialog />
              </div>
            </CardHeader>

            <CardContent className="px-5 sm:px-6">
              {modelsList.length === 0 ? (
                <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-border bg-[#F8FCFE] px-4 text-center text-sm text-muted-foreground">
                  Daftar perbandingan model belum tersedia.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <Table>
                    <TableHeader className="bg-[#F5FAFC]">
                      <TableRow className="hover:bg-[#F5FAFC]">
                        <TableHead className="px-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          Model
                        </TableHead>
                        <TableHead className="px-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          MAE ↓
                        </TableHead>
                        <TableHead className="px-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          RMSE ↓
                        </TableHead>
                        <TableHead className="px-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          Spearman vs US AQI ↑
                        </TableHead>
                        <TableHead className="px-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          Status
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {modelsList.map((row) => {
                        const isServed = Boolean(
                          servedModel && row.name === servedModel
                        )
                        const statusLabel = isServed
                          ? "Dipakai API"
                          : row.name === "Baseline"
                          ? "Acuan"
                          : "—"

                        return (
                          <TableRow
                            key={row.name}
                            className={cn(
                              isServed
                                ? "bg-[#E3F4FA] hover:bg-[#D8F0F7]"
                                : undefined
                            )}
                          >
                            <TableCell
                              className={cn(
                                "px-4 py-3.5 text-foreground",
                                isServed ? "font-bold" : "font-medium"
                              )}
                            >
                              {row.name}
                            </TableCell>
                            <TableCell
                              className={cn(
                                "px-4 py-3.5 text-foreground tabular-nums",
                                isServed ? "font-bold" : undefined
                              )}
                            >
                              {formatModelMetric(row.mae, 3)}
                            </TableCell>
                            <TableCell
                              className={cn(
                                "px-4 py-3.5 text-foreground tabular-nums",
                                isServed ? "font-bold" : undefined
                              )}
                            >
                              {formatModelMetric(row.rmse, 3)}
                            </TableCell>
                            <TableCell
                              className={cn(
                                "px-4 py-3.5 text-foreground tabular-nums",
                                isServed ? "font-bold" : undefined
                              )}
                            >
                              {formatModelMetric(row.spearman_us_aqi, 3)}
                            </TableCell>
                            <TableCell
                              className={cn(
                                "px-4 py-3.5 text-xs",
                                isServed
                                  ? "font-bold text-primary"
                                  : "text-muted-foreground"
                              )}
                            >
                              {statusLabel}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <ModelMaeChart models={modelsList} servedModel={servedModel} />
        </>
      ) : null}

      {/* Penjelasan statis cara kerja & batas penggunaan */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="rounded-2xl border border-border py-5 ring-0 sm:py-6">
          <CardHeader className="px-5 sm:px-6">
            <CardTitle className="text-lg font-bold text-foreground">
              Dari data menjadi prakiraan
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 px-5 sm:px-6">
            <ol className="space-y-3.5">
              {PIPELINE_STEPS.map((stepText, index) => (
                <li
                  key={stepText}
                  className="flex items-start gap-3 text-sm text-foreground"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground"
                  >
                    {index + 1}
                  </span>
                  <span className="leading-relaxed">{stepText}</span>
                </li>
              ))}
            </ol>

            {activeHealthModel || health?.trained_until ? (
              <div className="rounded-xl border border-border bg-[#F7FBFD] px-4 py-3 text-xs text-muted-foreground">
                <p>
                  <span className="font-semibold text-foreground">
                    Info sistem saat ini:
                  </span>{" "}
                  Model aktif{" "}
                  <span className="font-medium text-foreground">
                    {activeHealthModel || "—"}
                  </span>
                  {health?.trained_until
                    ? ` · Dilatih hingga ${formatShortIndonesianDate(
                        health.trained_until
                      )}`
                    : ""}
                  .
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-border py-5 ring-0 sm:py-6">
          <CardHeader className="px-5 sm:px-6">
            <CardTitle className="text-lg font-bold text-foreground">
              Batas penggunaan
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 sm:px-6">
            <ul className="space-y-3 text-sm text-foreground">
              {USAGE_LIMITATIONS.map((item) => (
                <li
                  key={item.text}
                  className={cn(
                    "leading-relaxed",
                    item.emphasis ? "font-bold text-foreground" : "text-foreground"
                  )}
                >
                  {item.text}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
