import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  addDaysToIsoDate,
  compareIsoDates,
  formatShortIndonesianDate,
} from "@/lib/formatters"
import { cn } from "@/lib/utils"

function buildPresets({ minPredictDate, dataFrom, dataUntil }) {
  if (!dataFrom || !dataUntil || !minPredictDate) return []

  // Contoh historis: prioritaskan 2026-01-10 bila masuk rentang (memiliki aktual),
  // atau 30 hari sebelum data_until agar selalu konsisten dengan dataset aktif.
  const preferredHistorical = "2026-01-10"
  const oneDayBeforeEnd = addDaysToIsoDate(dataUntil, -1)
  const historicalDate =
    compareIsoDates(preferredHistorical, minPredictDate) >= 0 &&
    oneDayBeforeEnd &&
    compareIsoDates(preferredHistorical, oneDayBeforeEnd) <= 0
      ? preferredHistorical
      : addDaysToIsoDate(dataUntil, -30) || minPredictDate

  const outOfRangeDate = addDaysToIsoDate(minPredictDate, -1)

  return [
    {
      isoDate: historicalDate,
      title: formatShortIndonesianDate(historicalDate),
      description: "Bandingkan prediksi dengan nilai aktual",
      highlight: true,
    },
    {
      isoDate: dataUntil,
      title: `${formatShortIndonesianDate(dataUntil)} (data terakhir)`,
      description: "Lihat contoh tanpa nilai aktual",
      highlight: false,
    },
    {
      isoDate: outOfRangeDate,
      title: `${formatShortIndonesianDate(outOfRangeDate)} (di luar rentang)`,
      description: "Lihat pesan validasi tanggal",
      highlight: false,
    },
  ].filter((item) => Boolean(item.isoDate))
}

export function DatePresetsDialog({
  open,
  onOpenChange,
  dataFrom,
  minPredictDate,
  dataUntil,
  onSelectPreset,
}) {
  const presets = buildPresets({ minPredictDate, dataFrom, dataUntil })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground">
            Pilihan cepat
          </DialogTitle>
          <DialogDescription>
            Pilih contoh tanggal dari rentang dataset untuk mengisi input tanggal acuan.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex flex-col gap-2.5">
          {presets.map((preset) => (
            <button
              key={preset.isoDate}
              type="button"
              onClick={() => {
                onSelectPreset(preset.isoDate)
                onOpenChange(false)
              }}
              className={cn(
                "w-full rounded-xl border px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                preset.highlight
                  ? "border-[#BCE3F0] bg-[#E3F4FA] hover:bg-[#D8F0F7]"
                  : "border-border bg-[#F7FBFD] hover:bg-muted"
              )}
            >
              <p className="text-sm font-bold text-foreground">{preset.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {preset.description}
              </p>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
