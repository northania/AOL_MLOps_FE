import { useContext } from "react"
import { HealthContext } from "@/context/health-context"

export function useHealth() {
  const context = useContext(HealthContext)
  if (!context) {
    throw new Error("useHealth harus digunakan di dalam HealthProvider.")
  }
  return context
}
