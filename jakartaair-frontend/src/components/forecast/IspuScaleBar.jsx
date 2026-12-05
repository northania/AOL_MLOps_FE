import { ISPU_LEGEND } from "@/lib/ispu"

/**
 * Menampilkan 5 segmen skala ISPU dan penanda posisi kategori
 * berdasarkan nilai category dari backend.
 */
export function IspuScaleBar({ category }) {
  const activeIndex = ISPU_LEGEND.findIndex(
    (item) => item.category.toLowerCase() === String(category || "").toLowerCase()
  )

  return (
    <div className="mt-6">
      <div
        className="grid grid-cols-5 gap-2"
        role="img"
        aria-label={
          category
            ? `Skala kategori ISPU dengan posisi saat ini di kategori ${category}`
            : "Skala kategori ISPU"
        }
      >
        {ISPU_LEGEND.map((item, idx) => {
          const isActive = idx === activeIndex
          return (
            <div key={item.category} className="relative flex items-center">
              <div
                className="h-1.5 w-full rounded-full"
                style={{ backgroundColor: item.color }}
              />
              {isActive ? (
                <span
                  className="absolute left-1/3 size-3 -translate-x-1/2 rounded-full bg-white shadow-xs"
                  style={{ border: `2.5px solid ${item.color}` }}
                  aria-hidden="true"
                />
              ) : null}
            </div>
          )
        })}
      </div>
      <p className="mt-2.5 text-xs text-muted-foreground">Skala kategori ISPU</p>
    </div>
  )
}
