import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  formatConcentration,
  formatDayMonthIndonesian,
  formatShortIndonesianDate,
} from "@/lib/formatters"

function ChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null

  const point = payload[0]?.payload
  if (!point) return null

  if (point.isTargetDate) {
    const hasForecast =
      point.forecastPm25 !== null && point.forecastPm25 !== undefined
    const hasActualTarget =
      point.actualTargetPm25 !== null && point.actualTargetPm25 !== undefined

    if (!hasForecast && !hasActualTarget) return null

    return (
      <div className="rounded-xl bg-[#164E78] px-3.5 py-2.5 text-white shadow-lg">
        <p className="text-[10px] font-semibold tracking-wider text-[#B6DDF0] uppercase">
          {formatShortIndonesianDate(point.date)} · TARGET PRAKIRAAN
        </p>
        {hasForecast ? (
          <p className="mt-1 text-sm font-bold tabular-nums">
            Prediksi: {formatConcentration(point.forecastPm25)} µg/m³
            {point.forecastCategory ? (
              <span className="font-medium text-[#D8F0F7]">
                {" "}
                · {point.forecastCategory}
              </span>
            ) : null}
          </p>
        ) : null}
        {hasActualTarget ? (
          <p className="mt-0.5 text-xs font-semibold text-[#E2F3FB] tabular-nums">
            Aktual: {formatConcentration(point.actualTargetPm25)} µg/m³
            {point.actualTargetCategory ? (
              <span className="font-normal text-[#B6DDF0]">
                {" "}
                · {point.actualTargetCategory}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
    )
  }

  const value = point.actualPm25
  if (value === null || value === undefined) return null

  return (
    <div className="rounded-xl bg-[#164E78] px-3.5 py-2.5 text-white shadow-lg">
      <p className="text-[10px] font-semibold tracking-wider text-[#B6DDF0] uppercase">
        {formatShortIndonesianDate(point.date)} · AKTUAL
      </p>
      <p className="mt-1 text-sm font-bold tabular-nums">
        {formatConcentration(value)} µg/m³
      </p>
    </div>
  )
}

function renderForecastDot(props) {
  const { cx, cy, payload } = props
  if (
    !payload?.isTargetDate ||
    payload.forecastPm25 === null ||
    payload.forecastPm25 === undefined ||
    typeof cx !== "number" ||
    typeof cy !== "number"
  ) {
    return null
  }

  return (
    <circle
      key={`forecast-dot-${payload.date}`}
      cx={cx}
      cy={cy}
      r={4.5}
      fill="#2878B5"
      stroke="#FFFFFF"
      strokeWidth={1.75}
    />
  )
}

function renderActualTargetDot(props) {
  const { cx, cy, payload } = props
  if (
    !payload?.isTargetDate ||
    payload.actualTargetPm25 === null ||
    payload.actualTargetPm25 === undefined ||
    typeof cx !== "number" ||
    typeof cy !== "number"
  ) {
    return null
  }

  return (
    <circle
      key={`actual-target-dot-${payload.date}`}
      cx={cx}
      cy={cy}
      r={4.5}
      fill="#164E78"
      stroke="#FFFFFF"
      strokeWidth={1.75}
    />
  )
}

function buildChartSeries({
  history,
  targetDate,
  forecastPm25,
  forecastCategory,
  actualTargetPm25,
  actualTargetCategory,
}) {
  const safeHistory = Array.isArray(history) ? history : []
  const points = safeHistory.map((item, index) => {
    const isLastHistory = index === safeHistory.length - 1
    return {
      date: item.date,
      label: formatDayMonthIndonesian(item.date),
      actualPm25: item.pm25 ?? null,
      // Konektor garis putus-putus memakai tanggal dan nilai aktual terakhir dari history
      forecastPm25:
        isLastHistory && targetDate && forecastPm25 !== null && forecastPm25 !== undefined
          ? (item.pm25 ?? null)
          : null,
      actualTargetPm25: null,
      isTargetDate: false,
      forecastCategory: null,
      actualTargetCategory: null,
    }
  })

  if (targetDate) {
    points.push({
      date: targetDate,
      label: formatDayMonthIndonesian(targetDate),
      actualPm25: null,
      forecastPm25: forecastPm25 ?? null,
      actualTargetPm25: actualTargetPm25 ?? null,
      isTargetDate: true,
      forecastCategory: forecastCategory || null,
      actualTargetCategory: actualTargetCategory || null,
    })
  }

  return points
}

export function Pm25TrendChart({
  history,
  targetDate,
  forecastPm25,
  forecastCategory,
  actualTargetPm25 = null,
  actualTargetCategory = null,
  title = "Tren 30 hari terakhir",
  actualSeriesLabel = "Aktual",
  forecastSeriesLabel = "Prakiraan",
  staleNotice = null,
  footerText = null,
}) {
  const chartData = buildChartSeries({
    history,
    targetDate,
    forecastPm25,
    forecastCategory,
    actualTargetPm25,
    actualTargetCategory,
  })

  const numericValues = chartData
    .flatMap((d) => [d.actualPm25, d.forecastPm25, d.actualTargetPm25])
    .filter((v) => typeof v === "number" && Number.isFinite(v))

  const maxDataVal = numericValues.length > 0 ? Math.max(...numericValues) : 60
  const yMax = Math.max(80, Math.ceil((maxDataVal + 10) / 20) * 20)

  const startDate = chartData[0]?.date
  const endDate = targetDate || chartData[chartData.length - 1]?.date
  const rangeSubtitle =
    startDate && endDate
      ? `${formatDayMonthIndonesian(startDate)}–${formatShortIndonesianDate(endDate)} / PM2.5 (µg/m³)`
      : "PM2.5 (µg/m³)"

  const lastIdx = chartData.length - 1
  const step = chartData.length > 10 ? 6 : 1
  const tickDates = chartData
    .filter(
      (_, i) => i === 0 || i === lastIdx || (i % step === 0 && lastIdx - i >= 3)
    )
    .map((d) => d.date)

  const hasActualTarget =
    actualTargetPm25 !== null && actualTargetPm25 !== undefined

  return (
    <Card className="rounded-2xl border border-border py-5 ring-0 sm:py-6">
      <CardHeader className="flex flex-col gap-3 px-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-lg font-bold text-foreground">
              {title}
            </CardTitle>
            {staleNotice ? (
              <Badge
                variant="outline"
                className="border-amber-300 bg-amber-50 text-amber-900"
              >
                {staleNotice}
              </Badge>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{rangeSubtitle}</p>
        </div>

        <div
          className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground"
          aria-label="Keterangan garis grafik"
        >
          <span className="inline-flex items-center gap-2 font-medium text-foreground">
            <span
              className="inline-block h-0.5 w-5 rounded-full bg-[#2878B5]"
              aria-hidden="true"
            />
            {actualSeriesLabel}
          </span>
          <span className="inline-flex items-center gap-2 font-medium text-foreground">
            <span
              className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#66B5D8]"
              aria-hidden="true"
            />
            {forecastSeriesLabel}
          </span>
          {hasActualTarget ? (
            <span className="inline-flex items-center gap-2 font-medium text-foreground">
              <span
                className="inline-block size-2.5 rounded-full bg-[#164E78]"
                aria-hidden="true"
              />
              Aktual H+1
            </span>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="px-3 sm:px-6">
        {chartData.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center px-4 text-center text-sm text-muted-foreground">
            Data riwayat tidak tersedia.
          </div>
        ) : (
          <div className="h-[240px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 12, right: 64, left: -12, bottom: 4 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="#E8F0F4"
                  strokeDasharray="0"
                />
                <XAxis
                  dataKey="date"
                  ticks={tickDates}
                  tickFormatter={formatDayMonthIndonesian}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#536D80", fontSize: 11 }}
                  dy={8}
                />
                <YAxis
                  domain={[0, yMax]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#536D80", fontSize: 11 }}
                  width={40}
                />
                <Tooltip
                  content={<ChartTooltip />}
                  cursor={{ stroke: "#B8D4E3", strokeWidth: 1 }}
                />
                <ReferenceLine
                  y={55.4}
                  stroke="#EAB308"
                  strokeDasharray="4 4"
                  label={{
                    value: "ISPU 55.4",
                    position: "right",
                    fill: "#536D80",
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <ReferenceLine
                  y={15}
                  stroke="#4ADE80"
                  strokeDasharray="4 4"
                  label={{
                    value: "WHO 15",
                    position: "right",
                    fill: "#536D80",
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="actualPm25"
                  name={actualSeriesLabel}
                  stroke="#2878B5"
                  strokeWidth={2.2}
                  dot={false}
                  activeDot={{
                    r: 4,
                    fill: "#2878B5",
                    stroke: "#FFFFFF",
                    strokeWidth: 1.5,
                  }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  type="linear"
                  dataKey="forecastPm25"
                  name={forecastSeriesLabel}
                  stroke="#66B5D8"
                  strokeWidth={2.2}
                  strokeDasharray="4 4"
                  dot={renderForecastDot}
                  activeDot={{
                    r: 4.5,
                    fill: "#2878B5",
                    stroke: "#FFFFFF",
                    strokeWidth: 1.5,
                  }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                {hasActualTarget ? (
                  <Line
                    type="linear"
                    dataKey="actualTargetPm25"
                    name="Aktual H+1"
                    stroke="none"
                    strokeWidth={0}
                    dot={renderActualTargetDot}
                    activeDot={{
                      r: 4.5,
                      fill: "#164E78",
                      stroke: "#FFFFFF",
                      strokeWidth: 1.5,
                    }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ) : null}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {footerText ? (
          <p className="mt-3 px-2 text-xs text-muted-foreground sm:px-0">
            {footerText}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
