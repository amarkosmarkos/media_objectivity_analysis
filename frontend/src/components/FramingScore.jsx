import { motion } from "framer-motion";

export default function FramingScore({ score }) {
  const percentage = Math.round(score * 100);
  const circumference = 2 * Math.PI * 42;
  const offset = circumference - score * circumference;

  const color =
    percentage >= 70
      ? "var(--color-accent-green)"
      : percentage >= 40
        ? "var(--color-accent-amber)"
        : "var(--color-accent-red)";

  const label =
    percentage >= 70
      ? "Alta diversidad"
      : percentage >= 40
        ? "Diversidad moderada"
        : "Baja diversidad";

  return (
    <div className="glass-card rounded-sm p-5 flex flex-col items-center">
      <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-ink-faint)] mb-5 self-stretch">
        Diversidad de framing
      </h3>

      <div className="relative w-28 h-28 mb-3">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="var(--color-rule)"
            strokeWidth="8"
          />
          <motion.circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.15, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="headline-display text-2xl font-bold tabular-nums" style={{ color }}>
            {percentage}
          </span>
        </div>
      </div>

      <span className="text-sm font-medium text-[var(--color-ink-muted)]">{label}</span>
      <p className="text-[11px] text-[var(--color-ink-faint)] mt-3 text-center leading-relaxed max-w-[220px]">
        Mide cuán distintos son los enfoques entre medios al cubrir el mismo evento (0 = idénticos,
        100 = totalmente distintos).
      </p>
    </div>
  );
}
