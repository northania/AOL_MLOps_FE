import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  getTodayJakartaIsoDate,
  getYesterdayJakartaIsoDate,
} from "@/lib/formatters"
import { buildTimeMachinePresets } from "@/lib/timeMachine"
import { cn } from "@/lib/utils"

export function DatePresetsDialog({
  open,
  onOpenChange,
  minPredictDate,
  dataUntil,
  onSelectPreset,
}) {
  const todayIso = getTodayJakartaIsoDate()
  const yesterdayIso = getYesterdayJakartaIsoDate()
  const presets = buildTimeMachinePresets({
    todayIso,
    yesterdayIso,
    minPredictDate,
    dataUntil,
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground">
            Pilihan cepat
          </DialogTitle>
          <DialogDescription>
            Pilih tanggal untuk mengisi input tanggal acuan (prediksi berlaku
            untuk 1 hari setelah tanggal acuan dan tidak langsung dikirim).
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex flex-col gap-2.5">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={preset.disabled}
              onClick={() => {
                if (!preset.isoDate || preset.disabled) return
                onSelectPreset(preset.isoDate)
                onOpenChange(false)
              }}
              className={cn(
                "w-full rounded-xl border px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-55",
                preset.id === "predict-today" && !preset.disabled
                  ? "border-[#BCE3F0] bg-[#E3F4FA] hover:bg-[#D8F0F7]"
                  : "border-border bg-[#F7FBFD] hover:bg-muted"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-foreground">
                  {preset.title}
                </p>
                {preset.badge ? (
                  <Badge
                    variant="outline"
                    className="border-amber-300 bg-amber-50 text-[11px] text-amber-900"
                  >
                    {preset.badge}
                  </Badge>
                ) : null}
              </div>
              {preset.datePairLabel ? (
                <p className="mt-0.5 text-xs font-semibold text-primary">
                  {preset.datePairLabel}
                </p>
              ) : null}
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {preset.description}
              </p>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
