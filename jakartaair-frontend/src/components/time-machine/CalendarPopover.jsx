import { useEffect, useMemo, useRef, useState } from "react"
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  addDaysToIsoDate,
  clampIsoDate,
  compareIsoDates,
  formatIsoDateParts,
  formatShortIndonesianDate,
  getDaysInMonth,
  getMondayBasedWeekday,
  isValidIsoDate,
  parseIsoDateParts,
} from "@/lib/formatters"
import { cn } from "@/lib/utils"

const WEEKDAY_HEADERS = [
  { short: "S", label: "Senin" },
  { short: "S", label: "Selasa" },
  { short: "R", label: "Rabu" },
  { short: "K", label: "Kamis" },
  { short: "J", label: "Jumat" },
  { short: "S", label: "Sabtu" },
  { short: "M", label: "Minggu" },
]

const MONTH_OPTIONS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
]

function shiftMonthClamped(isoDate, deltaMonths, minDate, maxDate) {
  const parts = parseIsoDateParts(isoDate)
  if (!parts) return minDate || maxDate
  const totalMonths = parts.year * 12 + (parts.month - 1) + deltaMonths
  const targetYear = Math.floor(totalMonths / 12)
  const targetMonth = (totalMonths % 12 + 12) % 12 + 1
  const maxDay = getDaysInMonth(targetYear, targetMonth)
  const targetDay = Math.min(parts.day, maxDay)
  return clampIsoDate(
    formatIsoDateParts(targetYear, targetMonth, targetDay),
    minDate,
    maxDate
  )
}

export function CalendarPopover({
  valueIso,
  minDate,
  maxDate,
  onApplyDate,
  disabled = false,
}) {
  const [open, setOpen] = useState(false)

  const initialDraft = useMemo(() => {
    const candidate = isValidIsoDate(valueIso) ? valueIso : maxDate || minDate
    return clampIsoDate(candidate, minDate, maxDate) || "2026-01-10"
  }, [valueIso, minDate, maxDate])

  const [draftIso, setDraftIso] = useState(initialDraft)
  const [focusedIso, setFocusedIso] = useState(initialDraft)
  const [viewYear, setViewYear] = useState(
    () => parseIsoDateParts(initialDraft)?.year ?? 2026
  )
  const [viewMonth, setViewMonth] = useState(
    () => parseIsoDateParts(initialDraft)?.month ?? 1
  )

  const dayButtonRefs = useRef(new Map())

  const handleOpenChange = (nextOpen) => {
    setOpen(nextOpen)
    if (nextOpen) {
      const next =
        clampIsoDate(
          isValidIsoDate(valueIso) ? valueIso : maxDate || minDate,
          minDate,
          maxDate
        ) || "2026-01-10"
      const parts = parseIsoDateParts(next)
      setDraftIso(next)
      setFocusedIso(next)
      if (parts) {
        setViewYear(parts.year)
        setViewMonth(parts.month)
      }
    }
  }

  useEffect(() => {
    if (!open) return
    const btn = dayButtonRefs.current.get(focusedIso)
    if (btn && document.activeElement !== btn) {
      // Fokuskan tombol tanggal saat navigasi keyboard aktif di grid kalender
      if (dayButtonRefs.current.has(focusedIso)) {
        // Hanya pindahkan fokus otomatis jika fokus saat ini sudah berada di dalam grid
        const activeInGrid = Array.from(dayButtonRefs.current.values()).includes(
          document.activeElement
        )
        if (activeInGrid) {
          btn.focus()
        }
      }
    }
  }, [focusedIso, open])

  const minParts = parseIsoDateParts(minDate)
  const maxParts = parseIsoDateParts(maxDate)
  const yearOptions = useMemo(() => {
    const startYear = minParts?.year ?? 2022
    const endYear = maxParts?.year ?? 2026
    const list = []
    for (let y = startYear; y <= endYear; y += 1) {
      list.push(y)
    }
    return list
  }, [minParts?.year, maxParts?.year])

  const daysInMonth = getDaysInMonth(viewYear, viewMonth)
  const firstWeekday = getMondayBasedWeekday(viewYear, viewMonth, 1)

  const cells = []
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push(null)
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = formatIsoDateParts(viewYear, viewMonth, day)
    const isDisabled =
      (minDate && compareIsoDates(iso, minDate) < 0) ||
      (maxDate && compareIsoDates(iso, maxDate) > 0)
    cells.push({ day, iso, isDisabled })
  }

  const moveFocusToDate = (candidateIso) => {
    const clamped = clampIsoDate(candidateIso, minDate, maxDate)
    if (!clamped) return
    const parts = parseIsoDateParts(clamped)
    if (parts) {
      setViewYear(parts.year)
      setViewMonth(parts.month)
    }
    setFocusedIso(clamped)
  }

  const handlePrevMonth = () => {
    const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1
    const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear
    if (minParts && prevYear * 12 + prevMonth < minParts.year * 12 + minParts.month) {
      return
    }
    setViewYear(prevYear)
    setViewMonth(prevMonth)
  }

  const handleNextMonth = () => {
    const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1
    const nextYear = viewMonth === 12 ? viewYear + 1 : viewYear
    if (maxParts && nextYear * 12 + nextMonth > maxParts.year * 12 + maxParts.month) {
      return
    }
    setViewYear(nextYear)
    setViewMonth(nextMonth)
  }

  const handleGridKeyDown = (event, cellIso) => {
    let targetIso = null

    switch (event.key) {
      case "ArrowLeft":
        targetIso = addDaysToIsoDate(cellIso, -1)
        break
      case "ArrowRight":
        targetIso = addDaysToIsoDate(cellIso, 1)
        break
      case "ArrowUp":
        targetIso = addDaysToIsoDate(cellIso, -7)
        break
      case "ArrowDown":
        targetIso = addDaysToIsoDate(cellIso, 7)
        break
      case "Home": {
        const parts = parseIsoDateParts(cellIso)
        if (parts) {
          const offset = getMondayBasedWeekday(parts.year, parts.month, parts.day)
          targetIso = addDaysToIsoDate(cellIso, -offset)
        }
        break
      }
      case "End": {
        const parts = parseIsoDateParts(cellIso)
        if (parts) {
          const offset =
            6 - getMondayBasedWeekday(parts.year, parts.month, parts.day)
          targetIso = addDaysToIsoDate(cellIso, offset)
        }
        break
      }
      case "PageUp":
        targetIso = shiftMonthClamped(cellIso, -1, minDate, maxDate)
        break
      case "PageDown":
        targetIso = shiftMonthClamped(cellIso, 1, minDate, maxDate)
        break
      case "Enter":
      case " ":
        event.preventDefault()
        setDraftIso(cellIso)
        return
      default:
        return
    }

    if (targetIso) {
      event.preventDefault()
      moveFocusToDate(targetIso)
    }
  }

  // Pastikan selalu ada satu sel di bulan aktif yang punya tabIndex=0 untuk akses keyboard
  const focusedInCurrentMonth = useMemo(() => {
    const parts = parseIsoDateParts(focusedIso)
    return parts && parts.year === viewYear && parts.month === viewMonth
  }, [focusedIso, viewYear, viewMonth])

  const fallbackTabStopIso = useMemo(() => {
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = formatIsoDateParts(viewYear, viewMonth, day)
      const beforeMin = minDate && compareIsoDates(iso, minDate) < 0
      const afterMax = maxDate && compareIsoDates(iso, maxDate) > 0
      if (!beforeMin && !afterMax) return iso
    }
    return null
  }, [daysInMonth, viewYear, viewMonth, minDate, maxDate])

  const canGoPrev =
    !minParts || viewYear * 12 + viewMonth > minParts.year * 12 + minParts.month
  const canGoNext =
    !maxParts || viewYear * 12 + viewMonth < maxParts.year * 12 + maxParts.month

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <button
            type="button"
            disabled={disabled}
            aria-label="Buka kalender pemilih tanggal"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-primary transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          />
        }
      >
        <CalendarIcon className="size-4" aria-hidden="true" />
      </PopoverTrigger>

      <PopoverContent align="start" className="w-[320px] p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Pilih bulan"
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              className="rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-sm font-bold text-foreground hover:bg-muted focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {MONTH_OPTIONS.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>

            <select
              aria-label="Pilih tahun"
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              className="rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-sm font-bold text-foreground hover:bg-muted focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={!canGoPrev}
              aria-label="Bulan sebelumnya"
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              disabled={!canGoNext}
              aria-label="Bulan berikutnya"
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <p className="mt-1.5 text-xs text-muted-foreground">
          Pilih tanggal acuan untuk prakiraan.
        </p>

        <div
          role="grid"
          aria-label={`Kalender ${MONTH_OPTIONS[viewMonth - 1]} ${viewYear}`}
          className="mt-4"
        >
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_HEADERS.map((day, idx) => (
              <div
                key={`${day.label}-${idx}`}
                aria-label={day.label}
                className="py-1 text-xs font-semibold text-muted-foreground"
              >
                {day.short}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-9" aria-hidden="true" />
              }

              const isSelected = cell.iso === draftIso
              const isTabStop = focusedInCurrentMonth
                ? cell.iso === focusedIso
                : cell.iso === fallbackTabStopIso

              return (
                <button
                  key={cell.iso}
                  ref={(el) => {
                    if (el) {
                      dayButtonRefs.current.set(cell.iso, el)
                    } else {
                      dayButtonRefs.current.delete(cell.iso)
                    }
                  }}
                  type="button"
                  disabled={cell.isDisabled}
                  tabIndex={isTabStop && !cell.isDisabled ? 0 : -1}
                  aria-label={formatShortIndonesianDate(cell.iso)}
                  aria-selected={isSelected}
                  onClick={() => {
                    setDraftIso(cell.iso)
                    setFocusedIso(cell.iso)
                  }}
                  onKeyDown={(e) => handleGridKeyDown(e, cell.iso)}
                  className={cn(
                    "inline-flex h-9 w-full items-center justify-center rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:text-muted-foreground/35",
                    isSelected
                      ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                      : "text-foreground hover:bg-secondary/70"
                  )}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          Tanggal dipilih:{" "}
          <span className="font-medium text-foreground">
            {formatShortIndonesianDate(draftIso)}
          </span>
        </p>

        <div className="mt-4 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setOpen(false)}
            className="min-h-10 px-4 text-primary"
          >
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onApplyDate(draftIso)
              setOpen(false)
            }}
            className="min-h-10 rounded-xl px-4"
          >
            Gunakan tanggal
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
