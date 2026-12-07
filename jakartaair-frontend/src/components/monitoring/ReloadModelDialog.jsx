import { useEffect, useRef, useState } from "react"
import { AlertCircle, Check, RefreshCw } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { formatShortIndonesianDate } from "@/lib/formatters"
import { reloadModel, USE_MOCKS } from "@/services/api"

export function ReloadModelDialog({
  open,
  onOpenChange,
  modelName,
  onReloadCompleted,
}) {
  const [step, setStep] = useState("confirm")
  const [reloadResult, setReloadResult] = useState(null)
  const [reloadError, setReloadError] = useState(null)
  const [refetchStatus, setRefetchStatus] = useState(null)
  const [retryingRefetch, setRetryingRefetch] = useState(false)

  const submittingRef = useRef(false)
  const abortControllerRef = useRef(null)

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const handleOpenChange = (nextOpen) => {
    // Cegah penutupan atau reset selama proses reload sedang berjalan
    if (step === "loading" || retryingRefetch) return
    if (!nextOpen) {
      setStep("confirm")
      setReloadError(null)
      setRefetchStatus(null)
    }
    onOpenChange(nextOpen)
  }

  const startReload = async ({ simulateFailure = false } = {}) => {
    if (submittingRef.current) return
    submittingRef.current = true

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setStep("loading")
    setReloadError(null)
    setRefetchStatus(null)

    try {
      const response = await reloadModel({
        simulateFailure,
        signal: controller.signal,
      })

      if (controller.signal.aborted) {
        submittingRef.current = false
        return
      }

      setReloadResult(response)

      const refreshSummary = await onReloadCompleted()
      if (controller.signal.aborted) {
        submittingRef.current = false
        return
      }

      if (refreshSummary.healthOk && refreshSummary.monitoringOk) {
        setRefetchStatus(refreshSummary)
        setStep("success")
      } else {
        setRefetchStatus(refreshSummary)
        setStep("partial_error")
      }
    } catch (err) {
      if (err?.name === "AbortError" || controller.signal.aborted) {
        submittingRef.current = false
        return
      }
      setReloadError(err)
      setStep("error")
    } finally {
      submittingRef.current = false
    }
  }

  const handleRetryRefetch = async () => {
    if (retryingRefetch) return
    setRetryingRefetch(true)
    try {
      const refreshSummary = await onReloadCompleted({
        onlyFailed: true,
        previousStatus: refetchStatus,
      })
      setRefetchStatus(refreshSummary)
      if (refreshSummary.healthOk && refreshSummary.monitoringOk) {
        setStep("success")
      }
    } finally {
      setRetryingRefetch(false)
    }
  }

  const activeModelName =
    refetchStatus?.updatedModelName || modelName || "Model aktif"

  const failedParts = []
  if (refetchStatus && !refetchStatus.healthOk) failedParts.push("/health")
  if (refetchStatus && !refetchStatus.monitoringOk) failedParts.push("/monitoring")

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={step !== "loading" && !retryingRefetch}
        className="max-w-md rounded-2xl p-6"
      >
        {step === "confirm" ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-foreground">
                Muat ulang model?
              </DialogTitle>
              <DialogDescription className="mt-1 leading-relaxed">
                Server akan memuat ulang artefak{" "}
                <span className="font-semibold text-foreground">
                  {activeModelName}
                </span>{" "}
                dan dataset yang sudah tersimpan tanpa me-restart server.
                Tindakan ini hanya memuat ulang berkas model, bukan melatih
                ulang model.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-6 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => handleOpenChange(false)}
                  className="min-h-10 rounded-xl px-4 text-primary"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  onClick={() => startReload({ simulateFailure: false })}
                  className="min-h-10 rounded-xl px-5 font-semibold"
                >
                  Muat ulang
                </Button>
              </div>

              {USE_MOCKS ? (
                <button
                  type="button"
                  onClick={() => startReload({ simulateFailure: true })}
                  className="mt-1 w-full rounded-xl border border-border bg-[#F5FAFC] px-4 py-2.5 text-left text-xs font-semibold text-primary transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Coba skenario gagal (mode mock)
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        {step === "loading" ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-foreground">
                Memuat ulang model...
              </DialogTitle>
              <DialogDescription className="mt-1 leading-relaxed">
                Menyiapkan versi model dan dataset tersimpan di server. Proses
                ini tidak melatih model baru.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-6 space-y-3" aria-busy="true">
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
              </div>
              <p className="text-xs text-muted-foreground">
                Mohon tunggu sebentar...
              </p>
            </div>
          </>
        ) : null}

        {step === "success" ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl font-bold text-foreground">
                <Check
                  className="size-5 shrink-0 text-[#16A34A]"
                  aria-hidden="true"
                />
                Model berhasil dimuat ulang
              </DialogTitle>
              <DialogDescription className="mt-1 leading-relaxed">
                {reloadResult?.trained_until ? (
                  <>
                    {activeModelName} siap digunakan. Tanggal pelatihan terakhir:{" "}
                    <span className="font-semibold text-foreground">
                      {formatShortIndonesianDate(reloadResult.trained_until)}
                    </span>
                    .
                  </>
                ) : (
                  <>
                    {activeModelName} siap digunakan dengan berkas model dan
                    dataset yang tersedia di server.
                  </>
                )}
              </DialogDescription>
            </DialogHeader>

            <p className="mt-3 text-xs text-primary">
              Informasi sistem dan data monitoring telah diperbarui.
            </p>

            <div className="mt-6 flex justify-end">
              <Button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="min-h-10 rounded-xl px-5 font-semibold"
              >
                Selesai
              </Button>
            </div>
          </>
        ) : null}

        {step === "partial_error" ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-foreground">
                Model dimuat ulang, pembaruan tampilan gagal
              </DialogTitle>
              <DialogDescription className="mt-1 leading-relaxed">
                Permintaan muat ulang model ke server berhasil, tetapi pembaruan
                data tampilan mengalami kendala.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 flex flex-col gap-3">
              <div className="rounded-xl border border-[#BCE3F0] bg-[#E8F6FA] px-3.5 py-2.5 text-xs text-foreground">
                <p className="font-semibold">
                  1. Muat ulang model di server berhasil
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  {activeModelName} aktif
                  {reloadResult?.trained_until
                    ? ` dengan pelatihan terakhir ${formatShortIndonesianDate(
                        reloadResult.trained_until
                      )}`
                    : ""}
                  .
                </p>
              </div>

              <Alert variant="destructive" className="border-destructive/30 bg-card p-3.5">
                <AlertCircle className="size-4" aria-hidden="true" />
                <AlertTitle className="text-xs font-bold">
                  2. Gagal menyegarkan {failedParts.join(" dan ")}
                </AlertTitle>
                <AlertDescription className="text-xs">
                  {refetchStatus?.healthError?.message ||
                    refetchStatus?.monitoringError?.message ||
                    "Data di halaman mungkin masih menampilkan versi sebelum reload."}
                </AlertDescription>
              </Alert>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={retryingRefetch}
                onClick={() => handleOpenChange(false)}
                className="min-h-10 rounded-xl px-4 text-primary"
              >
                Tutup
              </Button>
              <Button
                type="button"
                disabled={retryingRefetch}
                onClick={handleRetryRefetch}
                className="min-h-10 gap-1.5 rounded-xl px-5 font-semibold"
              >
                <RefreshCw
                  className={retryingRefetch ? "size-3.5 animate-spin" : "size-3.5"}
                  aria-hidden="true"
                />
                {retryingRefetch ? "Memuat ulang..." : "Muat ulang tampilan"}
              </Button>
            </div>
          </>
        ) : null}

        {step === "error" ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-destructive">
                Model gagal dimuat ulang
              </DialogTitle>
              <DialogDescription className="mt-1 leading-relaxed">
                Model sebelumnya tetap digunakan.{" "}
                {reloadError?.message || "Silakan coba lagi beberapa saat."}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleOpenChange(false)}
                className="min-h-10 rounded-xl px-4 text-primary"
              >
                Tutup
              </Button>
              <Button
                type="button"
                onClick={() => startReload({ simulateFailure: false })}
                className="min-h-10 rounded-xl px-5 font-semibold"
              >
                Coba lagi
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
