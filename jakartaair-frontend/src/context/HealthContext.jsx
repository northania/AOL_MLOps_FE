import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { HealthContext } from "@/context/health-context"
import { addDaysToIsoDate } from "@/lib/formatters"
import { getHealth } from "@/services/api"

export function HealthProvider({ children }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const manualControllerRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    getHealth({ signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return
        setData(response)
        setError(null)
        setLoading(false)
      })
      .catch((err) => {
        if (err?.name === "AbortError" || controller.signal.aborted) return
        setError(err)
        setLoading(false)
      })

    return () => {
      controller.abort()
      manualControllerRef.current?.abort()
    }
  }, [])

  const refetch = useCallback(async () => {
    manualControllerRef.current?.abort()
    const controller = new AbortController()
    manualControllerRef.current = controller

    setLoading(true)
    setError(null)

    try {
      const response = await getHealth({ signal: controller.signal })
      if (controller.signal.aborted) return { ok: false, aborted: true }
      setData(response)
      setLoading(false)
      return { ok: true, data: response }
    } catch (err) {
      if (err?.name === "AbortError" || controller.signal.aborted) {
        return { ok: false, aborted: true }
      }
      setError(err)
      setLoading(false)
      return { ok: false, error: err }
    }
  }, [])

  const value = useMemo(() => {
    // build_features di backend memakai lag maksimum 30 hari dari data_from
    const minPredictDate = data?.data_from
      ? addDaysToIsoDate(data.data_from, 30)
      : null

    return {
      data,
      minPredictDate,
      loading,
      error,
      retry: refetch,
      refetch,
    }
  }, [data, loading, error, refetch])

  return (
    <HealthContext.Provider value={value}>{children}</HealthContext.Provider>
  )
}
