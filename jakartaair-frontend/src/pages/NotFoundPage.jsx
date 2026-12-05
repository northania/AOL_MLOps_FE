import { Link } from "react-router-dom"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export function NotFoundPage() {
  return (
    <Card className="mx-auto mt-4 w-full max-w-lg text-center">
      <CardHeader>
        <CardTitle className="text-xl text-foreground">
          Halaman tidak ditemukan
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 text-sm text-muted-foreground">
        <p>
          Alamat yang Anda buka tidak tersedia di aplikasi JakartaAir.
        </p>
        <Link
          to="/"
          className={cn(buttonVariants({ variant: "default" }), "min-h-10 px-4")}
        >
          Kembali ke Prakiraan
        </Link>
      </CardContent>
    </Card>
  )
}
