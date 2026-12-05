import { lazy } from "react"
import { Route, Routes } from "react-router-dom"
import { AppLayout } from "@/components/layout/AppLayout"
import { HealthProvider } from "@/context/HealthContext"

const ForecastPage = lazy(() =>
  import("@/pages/ForecastPage").then((mod) => ({ default: mod.ForecastPage }))
)
const TimeMachinePage = lazy(() =>
  import("@/pages/TimeMachinePage").then((mod) => ({
    default: mod.TimeMachinePage,
  }))
)
const MonitoringPage = lazy(() =>
  import("@/pages/MonitoringPage").then((mod) => ({
    default: mod.MonitoringPage,
  }))
)
const AboutModelPage = lazy(() =>
  import("@/pages/AboutModelPage").then((mod) => ({
    default: mod.AboutModelPage,
  }))
)
const NotFoundPage = lazy(() =>
  import("@/pages/NotFoundPage").then((mod) => ({ default: mod.NotFoundPage }))
)

export default function App() {
  return (
    <HealthProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<ForecastPage />} />
          <Route path="/time-machine" element={<TimeMachinePage />} />
          <Route path="/monitoring" element={<MonitoringPage />} />
          <Route path="/tentang-model" element={<AboutModelPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </HealthProvider>
  )
}
