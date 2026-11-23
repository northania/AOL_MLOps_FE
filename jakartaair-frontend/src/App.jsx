import { Button } from "@/components/ui/button"

export default function App() {
  return (
    <main className="min-h-screen bg-slate-50 p-10">
      <h1 className="mb-2 text-3xl font-bold text-blue-900">
        JakartaAir
      </h1>

      <p className="mb-6 text-slate-600">
        Setup frontend berhasil.
      </p>

      <Button>Lihat prakiraan</Button>
    </main>
  )
}