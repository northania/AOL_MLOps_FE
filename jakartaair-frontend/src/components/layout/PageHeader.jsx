import { DataStatusPill } from "@/components/layout/DataStatusPill"

export function PageHeader({ title, description, statusSubtitle }) {
  return (
    <section className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">
        <DataStatusPill subtitle={statusSubtitle} />
      </div>
    </section>
  )
}
