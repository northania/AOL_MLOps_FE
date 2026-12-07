export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true"
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "")

async function loadMockModule() {
  return import("@/mocks/mockData")
}

export class ApiError extends Error {
  constructor(message, { status = 0, detail = null } = {}) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.detail = detail
  }
}

/**
 * Pengaturan pengujian internal saat VITE_USE_MOCKS=true (bukan fitur utama pengguna).
 * Developer dapat menguji state error, kosong, atau delay lewat query URL:
 * - ?mockError=health|predict|monitoring|models|reload
 * - ?mockEmpty=models
 * - ?mockDelay=1200
 * atau lewat window.__JAKARTAAIR_MOCK__ = { errorEndpoint: "health", emptyEndpoint: "models", delayMs: 1200 }
 */
function getMockTestOverrides() {
  if (typeof window === "undefined") {
    return { errorEndpoint: null, emptyEndpoint: null, delayMs: 300 }
  }

  const params = new URLSearchParams(window.location.search)
  const globalOverride = window.__JAKARTAAIR_MOCK__ || {}
  const errorEndpoint = globalOverride.errorEndpoint ?? params.get("mockError")
  const emptyEndpoint = globalOverride.emptyEndpoint ?? params.get("mockEmpty")
  const rawDelay = globalOverride.delayMs ?? params.get("mockDelay")
  const parsedDelay = rawDelay !== null && rawDelay !== undefined ? Number(rawDelay) : 300

  return {
    errorEndpoint: errorEndpoint || null,
    emptyEndpoint: emptyEndpoint || null,
    delayMs: Number.isFinite(parsedDelay) && parsedDelay >= 0 ? parsedDelay : 300,
  }
}

function waitWithSignal(ms, signal) {
  if (ms <= 0) {
    if (signal?.aborted) {
      return Promise.reject(new DOMException("Aborted", "AbortError"))
    }
    return Promise.resolve()
  }

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"))
      return
    }

    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException("Aborted", "AbortError"))
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, ms)

    signal?.addEventListener("abort", onAbort, { once: true })
  })
}

function extractErrorMessage(payload, status) {
  const detail = payload?.detail
  if (typeof detail === "string" && detail.trim()) {
    return detail
  }

  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => {
        if (typeof item === "string") return item
        if (item && typeof item.msg === "string") {
          const locParts = Array.isArray(item.loc)
            ? item.loc.filter((part) => part !== "query" && part !== "body")
            : []
          const field = locParts.length > 0 ? locParts.join(".") : null
          return field ? `${field}: ${item.msg}` : item.msg
        }
        return null
      })
      .filter(Boolean)

    if (messages.length > 0) {
      return messages.join("; ")
    }
  }

  return `Permintaan gagal dengan status ${status}.`
}

async function requestJson(path, { method = "GET", signal } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: "application/json",
      },
      signal,
    })
  } catch (err) {
    if (err?.name === "AbortError") throw err
    throw new ApiError(
      "Tidak dapat terhubung ke server backend. Pastikan API berjalan.",
      { status: 0, detail: err?.message || "Network error" }
    )
  }

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    const message = extractErrorMessage(payload, response.status)
    throw new ApiError(message, {
      status: response.status,
      detail: payload?.detail ?? message,
    })
  }

  return payload
}

async function runMock(endpointKey, handler, signal) {
  const { errorEndpoint, delayMs } = getMockTestOverrides()
  await waitWithSignal(delayMs, signal)

  const errorTargets = errorEndpoint
    ? String(errorEndpoint)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : []

  if (errorTargets.includes(endpointKey)) {
    throw new ApiError(`Simulasi error pada endpoint ${endpointKey}.`, {
      status: 500,
      detail: `Simulasi kegagalan ${endpointKey} (mode mock).`,
    })
  }

  return handler()
}

export async function getHealth({ signal } = {}) {
  if (USE_MOCKS) {
    return runMock(
      "health",
      async () => {
        const { MOCK_HEALTH } = await loadMockModule()
        return { ...MOCK_HEALTH }
      },
      signal
    )
  }
  return requestJson("/health", { signal })
}

export async function getPredict({ date, signal } = {}) {
  if (USE_MOCKS) {
    return runMock(
      "predict",
      async () => {
        const { buildMockPredictResponse } = await loadMockModule()
        const result = buildMockPredictResponse(date)
        if (!result.ok) {
          throw new ApiError(result.detail, {
            status: result.status,
            detail: result.detail,
          })
        }
        return result.data
      },
      signal
    )
  }

  const query = date ? `?date=${encodeURIComponent(date)}` : ""
  return requestJson(`/predict${query}`, { signal })
}

export async function getMonitoring({ simulateDrift = false, signal } = {}) {
  if (USE_MOCKS) {
    return runMock(
      "monitoring",
      async () => {
        const { MOCK_MONITORING_NORMAL, MOCK_MONITORING_SIMULATED } =
          await loadMockModule()
        return simulateDrift
          ? structuredClone(MOCK_MONITORING_SIMULATED)
          : structuredClone(MOCK_MONITORING_NORMAL)
      },
      signal
    )
  }

  const query = simulateDrift ? "?simulate_drift=true" : ""
  return requestJson(`/monitoring${query}`, { signal })
}

export async function getModels({ signal } = {}) {
  if (USE_MOCKS) {
    return runMock(
      "models",
      async () => {
        const { MOCK_MODELS } = await loadMockModule()
        const { emptyEndpoint } = getMockTestOverrides()
        const emptyTargets = emptyEndpoint
          ? String(emptyEndpoint)
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean)
          : []
        const result = structuredClone(MOCK_MODELS)
        if (emptyTargets.includes("models")) {
          result.models = []
        }
        return result
      },
      signal
    )
  }
  return requestJson("/models", { signal })
}

export async function reloadModel({ simulateFailure = false, signal } = {}) {
  if (USE_MOCKS) {
    return runMock(
      "reload",
      async () => {
        if (simulateFailure) {
          throw new ApiError("Simulasi gagal memuat ulang model.", {
            status: 500,
            detail: "Simulasi gagal. Data asli tidak berubah.",
          })
        }
        const { MOCK_RELOAD_RESPONSE } = await loadMockModule()
        return { ...MOCK_RELOAD_RESPONSE }
      },
      signal
    )
  }

  return requestJson("/reload", { method: "POST", signal })
}
