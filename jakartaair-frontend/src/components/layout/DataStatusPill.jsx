import { Clock } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { useHealth } from "@/hooks/useHealth"
import {
  formatJakartaDateTime,
  formatShortIndonesianDate,
} from "@/lib/formatters"

/**
 * Kotak status batas dataset dan waktu pembaruan (dari /health) yang muncul
 * di kanan atas pada desktop dan di bawah subjudul pada layar sempit.
 */
export function DataStatusPill({ subtitle }) {
  const { data, loading, error } = useHealth()

  if (loading && !data) {
    return <Skeleton className="h-12 w-full rounded-xl sm:w-64" />
  }

  if (error && !data) {
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-destructive/30 bg-white px-3.5 py-2.5 text-xs text-destructive">
        <Clock className="size-4 shrink-0" />
        <span>Status data tidak tersedia</span>
      </div>
    )
  }

  const formattedDate = data?.data_until
    ? formatShortIndonesianDate(data.data_until)
    : "—"
  const dataUpdatedText = formatJakartaDateTime(data?.data_updated_at)
  const predictionIssuedText = formatJakartaDateTime(data?.prediction_issued_at)

  return (
    <div className="inline-flex items-start gap-2.5 rounded-xl border border-[#C6E5F0] bg-[#E8F6FA] px-3.5 py-2.5 text-left">
      <Clock
        className="mt-0.5 size-4 shrink-0 text-[#2878B5]"
        aria-hidden="true"
      />
      <div className="space-y-0.5 leading-tight">
        <p className="text-xs font-semibold text-[#164E78]">
          Batas dataset: {formattedDate}
        </p>
        {dataUpdatedText ? (
          <p className="text-[11px] text-[#536D80]">
            Data diperbarui: {dataUpdatedText}
          </p>
        ) : null}
        {predictionIssuedText ? (
          <p className="text-[11px] text-[#536D80]">
            Prakiraan terbit: {predictionIssuedText}
          </p>
        ) : null}
        {subtitle ? (
          <p className="text-[11px] text-[#536D80]">{subtitle}</p>
        ) : null}
      </div>
    </div>
  )
}
