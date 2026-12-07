import { Suspense } from "react"
import { AlertCircle, AlertTriangle, RefreshCw, Wind } from "lucide-react"
import { Link, NavLink, Outlet } from "react-router-dom"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useHealth } from "@/hooks/useHealth"
import { formatShortIndonesianDate } from "@/lib/formatters"
import { cn } from "@/lib/utils"

const NAV_ITEMS = [
  { to: "/", label: "Prakiraan", end: true },
  { to: "/time-machine", label: "Time Machine", end: false },
  { to: "/monitoring", label: "Monitoring", end: false },
  { to: "/tentang-model", label: "Tentang Model", end: false },
]

export function AppLayout() {
  const { data: health, loading: healthLoading, error: healthError, retry } = useHealth()

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-2.5 px-4 py-3 sm:px-6 md:h-[72px] md:flex-row md:items-center md:justify-between md:py-0">
          <Link
            to="/"
            className="inline-flex w-fit items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
              <Wind className="size-5" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-lg font-bold tracking-tight text-foreground">
                JakartaAir
              </span>
              <span className="mt-0.5 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                Forecast
              </span>
            </span>
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="flex flex-wrap items-center gap-1 sm:gap-1.5"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "inline-flex min-h-11 items-center justify-center rounded-xl px-3.5 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 md:min-h-10",
                    isActive
                      ? "bg-secondary font-semibold text-foreground"
                      : "font-medium text-primary hover:bg-muted hover:text-foreground"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        {healthError ? (
          <Alert variant="destructive" className="border-destructive/30 bg-card p-4">
            <AlertCircle className="size-4" />
            <AlertTitle>Gagal memuat informasi dasar sistem</AlertTitle>
            <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span>
                {healthError.message || "Terjadi kesalahan saat menghubungi endpoint /health."}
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
        ) : null}

        {health?.api_disk_in_sync === false ? (
          <Alert className="rounded-xl border-amber-300 bg-amber-50/90 px-4 py-3 text-amber-950">
            <AlertTriangle className="size-4 text-amber-700" aria-hidden="true" />
            <AlertTitle className="text-xs font-bold text-amber-950">
              Pembaruan data belum dimuat oleh API
            </AlertTitle>
            <AlertDescription className="text-xs text-amber-900">
              Data terbaru di disk belum tersinkron dengan versi yang sedang
              dilayani API.
            </AlertDescription>
          </Alert>
        ) : null}

        <Suspense
          fallback={
            <div
              className="flex flex-col gap-6"
              aria-busy="true"
              aria-label="Memuat halaman"
            >
              <div className="flex flex-col gap-2">
                <Skeleton className="h-8 w-56" />
                <Skeleton className="h-4 w-80 max-w-full" />
              </div>
              <Skeleton className="h-64 w-full rounded-2xl" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      <footer className="mx-auto w-full max-w-[1120px] px-4 pb-8 pt-2 text-xs text-muted-foreground sm:px-6">
        {healthLoading && !health ? (
          <Skeleton className="h-4 w-64" />
        ) : health ? (
          <p>
            {health.model}
            {health.trained_until
              ? `, dilatih hingga ${formatShortIndonesianDate(health.trained_until)}`
              : health.data_until
              ? ` · Batas dataset ${formatShortIndonesianDate(health.data_until)}`
              : ""}
          </p>
        ) : (
          <p>Informasi model belum tersedia.</p>
        )}
      </footer>
    </div>
  )
}
