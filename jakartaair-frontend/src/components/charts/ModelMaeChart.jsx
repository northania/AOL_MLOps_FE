import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatModelMetric } from "@/lib/formatters"

function MaeChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null
  const item = payload[0]?.payload
  if (!item) return null

  return (
    <div className="rounded-xl bg-[#164E78] px-3.5 py-2.5 text-white shadow-lg">
      <p className="text-xs font-bold">{item.name}</p>
      <p className="mt-1 text-xs text-[#D8F0F7] tabular-nums">
        MAE: {formatModelMetric(item.mae, 3)} µg/m³
      </p>
      {item.isServed ? (
        <p className="mt-0.5 text-[11px] font-semibold text-[#93D5EE]">
          Dipakai API
        </p>
      ) : null}
    </div>
  )
}

export function ModelMaeChart({ models, servedModel }) {
  const safeModels = Array.isArray(models) ? models : []
  const chartData = safeModels
    .filter((item) => item.mae !== null && item.mae !== undefined && Number.isFinite(Number(item.mae)))
    .map((item) => ({
      name: item.name,
      mae: Number(item.mae),
      isServed: Boolean(servedModel && item.name === servedModel),
    }))

  const maxMae =
    chartData.length > 0 ? Math.max(...chartData.map((item) => item.mae)) : 12
  const xMax = Math.max(14, Math.ceil(maxMae + 1.5))

  const chartHeight = Math.max(150, chartData.length * 38 + 32)

  return (
    <Card className="rounded-2xl border border-border py-5 ring-0 sm:py-6">
      <CardHeader className="px-5 sm:px-6">
        <CardTitle className="text-base font-bold text-foreground sm:text-lg">
          MAE per model
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Galat absolut rata-rata (µg/m³). Lebih rendah lebih baik.
        </p>
      </CardHeader>

      <CardContent className="px-3 sm:px-6">
        {chartData.length === 0 ? (
          <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-border bg-[#F8FCFE] px-4 text-center text-sm text-muted-foreground">
            Belum ada data MAE model untuk ditampilkan.
          </div>
        ) : (
          <div className="w-full min-w-0" style={{ height: `${chartHeight}px` }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 56, left: 4, bottom: 16 }}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke="#EEF4F7"
                  strokeDasharray="0"
                />
                <XAxis
                  type="number"
                  domain={[0, xMax]}
                  ticks={[0, xMax]}
                  tickFormatter={(val) =>
                    val === xMax ? `${val} µg/m³` : String(val)
                  }
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#536D80", fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={132}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#164E78", fontSize: 12, fontWeight: 500 }}
                />
                <Tooltip
                  content={<MaeChartTooltip />}
                  cursor={{ fill: "#F0F7FA" }}
                />
                <Bar
                  dataKey="mae"
                  barSize={14}
                  radius={[6, 6, 6, 6]}
                  isAnimationActive={false}
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.isServed ? "#2878B5" : "#66B5D8"}
                    />
                  ))}
                  <LabelList
                    dataKey="mae"
                    position="right"
                    formatter={(val) => formatModelMetric(val, 3)}
                    style={{
                      fill: "#164E78",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
