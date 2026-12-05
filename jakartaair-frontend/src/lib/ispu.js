/**
 * Data statis legenda ISPU PM2.5 dari docs/backend-contract.pdf (Bagian 5).
 * Klasifikasi nilai PM2.5 menjadi kategori dilakukan oleh backend;
 * frontend hanya memakai field category/color dari API dan tabel legenda ini.
 */
export const ISPU_LEGEND = [
  {
    category: "Baik",
    rangeLabel: "0–15,5",
    color: "#16A34A",
    textColor: "#FFFFFF",
  },
  {
    category: "Sedang",
    rangeLabel: "15,6–55,4",
    color: "#2563EB",
    textColor: "#FFFFFF",
  },
  {
    category: "Tidak Sehat",
    rangeLabel: "55,5–150,4",
    color: "#EAB308",
    textColor: "#111827", // Kontrak: gunakan teks gelap di atas warna kuning
  },
  {
    category: "Sangat Tidak Sehat",
    rangeLabel: "150,5–250,4",
    color: "#DC2626",
    textColor: "#FFFFFF",
  },
  {
    category: "Berbahaya",
    rangeLabel: ">250,4",
    color: "#111827",
    textColor: "#FFFFFF",
  },
]

/**
 * Mengembalikan warna teks kontras (#111827 atau #FFFFFF) berdasarkan
 * warna latar atau nama kategori dari backend.
 */
export function getContrastTextColor(hexColor, category) {
  if (category === "Tidak Sehat") return "#111827"
  if (typeof hexColor !== "string") return "#FFFFFF"

  const normalized = hexColor.trim().replace(/^#/, "")
  if (normalized.toUpperCase() === "EAB308") return "#111827"
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return "#FFFFFF"

  const r = parseInt(normalized.slice(0, 2), 16) / 255
  const g = parseInt(normalized.slice(2, 4), 16) / 255
  const b = parseInt(normalized.slice(4, 6), 16) / 255
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b

  return luminance > 0.55 ? "#111827" : "#FFFFFF"
}
