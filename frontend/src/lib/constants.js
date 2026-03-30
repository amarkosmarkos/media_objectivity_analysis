export const NEWSPAPER_COLORS = {
  "El País": "#2563eb",
  "El Mundo": "#dc2626",
  ABC: "#f59e0b",
  "La Vanguardia": "#8b5cf6",
  "El Confidencial": "#06b6d4",
  "La Razón": "#ec4899",
  "elDiario.es": "#22c55e",
  InfoLibre: "#f97316",
  "OK Diario": "#64748b",
  "20 Minutos": "#14b8a6",
};

const FALLBACK_NEWSPAPER = "#6b6b6b";

/** Resolves legend/chart color even when API strings differ slightly from map keys. */
export function colorForNewspaper(name) {
  if (name == null || name === "") return FALLBACK_NEWSPAPER;
  const trimmed = String(name).trim();
  if (NEWSPAPER_COLORS[trimmed]) return NEWSPAPER_COLORS[trimmed];
  const lower = trimmed.toLowerCase();
  const key = Object.keys(NEWSPAPER_COLORS).find((k) => k.toLowerCase() === lower);
  return key ? NEWSPAPER_COLORS[key] : FALLBACK_NEWSPAPER;
}

export const PARTY_COLORS = {
  PP: "#1d4ed8",
  PSOE: "#dc2626",
  Vox: "#65a30d",
  Sumar: "#e11d48",
  Podemos: "#7c3aed",
  ERC: "#f59e0b",
  Bildu: "#06b6d4",
  PNV: "#059669",
  Ciudadanos: "#f97316",
  Gobierno: "#6b7280",
  Junts: "#0ea5e9",
  BNG: "#3b82f6",
};

export const SENTIMENT_LABELS = {
  positive: { label: "Positivo", color: "#22c55e" },
  negative: { label: "Negativo", color: "#ef4444" },
  neutral: { label: "Neutro", color: "#6b7280" },
};
