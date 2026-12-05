import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ISPU_LEGEND } from "@/lib/ispu"

export function IspuLegendCard() {
  return (
    <Card className="rounded-2xl border border-border py-5 ring-0">
      <CardHeader className="px-5 pb-1">
        <CardTitle className="text-sm font-bold text-foreground">
          Legenda ISPU PM2.5
        </CardTitle>
      </CardHeader>
      <CardContent className="px-5">
        <ul className="space-y-2.5">
          {ISPU_LEGEND.map((item) => (
            <li
              key={item.category}
              className="flex items-center justify-between gap-3 text-xs"
            >
              <span className="inline-flex items-center gap-2.5 font-medium text-foreground">
                <span
                  className="size-2.5 shrink-0 rounded-[3px]"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                {item.category}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {item.rangeLabel}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
