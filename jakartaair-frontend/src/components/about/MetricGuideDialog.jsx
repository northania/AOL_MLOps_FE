import { HelpCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

const METRIC_GUIDE_ITEMS = [
  {
    title: "MAE: Rata-rata galat absolut",
    description:
      "Rata-rata besar kesalahan prediksi dibandingkan nilai aktual dalam µg/m³. Nilai lebih kecil lebih baik.",
  },
  {
    title: "RMSE: Lebih peka terhadap galat besar",
    description:
      "Ukuran kesalahan dalam µg/m³ yang lebih menekankan error besar atau prediksi yang meleset jauh. Nilai lebih kecil lebih baik.",
  },
  {
    title: "Spearman vs US AQI: Korelasi peringkat",
    description:
      "Mengukur hubungan peringkat antara prediksi dan US AQI. Nilai mendekati 1 berarti urutan peringkat lebih sejalan; metrik ini bukan persentase akurasi kategori ISPU.",
  },
]

export function MetricGuideDialog() {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-9 gap-1.5 rounded-xl border-border bg-card px-3 text-xs font-semibold text-primary hover:bg-muted hover:text-foreground"
          />
        }
      >
        <HelpCircle className="size-3.5 shrink-0" aria-hidden="true" />
        Panduan metrik
      </DialogTrigger>

      <DialogContent className="max-w-lg rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground">
            Memahami metrik model
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Penjelasan ringkas metrik evaluasi yang dipakai pada tabel perbandingan model.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex flex-col gap-4">
          {METRIC_GUIDE_ITEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-border bg-[#F7FBFD] px-4 py-3"
            >
              <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
