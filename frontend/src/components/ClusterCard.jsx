import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, EyeOff } from "lucide-react";
import { NEWSPAPER_COLORS, PARTY_COLORS } from "../lib/constants";

const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0 },
};

export default function ClusterCard({ cluster }) {
  const ba = cluster.bias_analysis;
  const beneficiary = ba?.political_beneficiary;
  const gapCount = ba?.coverage_gap?.length || 0;

  const newspapers = [...new Set(cluster.headlines.map((h) => h.newspaper))];

  return (
    <motion.article variants={item}>
      <Link
        to={`/cluster/${cluster.id}`}
        className="glass-card rounded-sm p-5 sm:p-6 block transition-all duration-300 hover:-translate-y-0.5 group relative overflow-hidden"
      >
        <div
          className="absolute left-0 top-0 bottom-0 w-[3px] bg-[var(--color-masthead)] opacity-90 group-hover:opacity-100 transition-opacity"
          aria-hidden
        />

        <h3 className="headline-display text-lg sm:text-xl font-semibold leading-snug text-[var(--color-ink)] group-hover:text-[var(--color-masthead)] transition-colors pl-2 mb-4">
          {cluster.topic_summary || "Evento sin resumen"}
        </h3>

        <div className="flex flex-wrap gap-1.5 mb-4 pl-2">
          {newspapers.map((name) => (
            <span
              key={name}
              className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 border border-[var(--color-rule)] bg-[var(--color-paper)]"
              style={{
                color: NEWSPAPER_COLORS[name] || "var(--color-ink-muted)",
              }}
            >
              {name}
            </span>
          ))}
        </div>

        <div className="flex items-end justify-between gap-3 mt-auto pt-4 border-t border-[var(--color-rule)] pl-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {beneficiary && (
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-2 h-2 shrink-0 rounded-full ring-2 ring-[var(--color-paper-elevated)]"
                  style={{
                    backgroundColor: PARTY_COLORS[beneficiary.entity] || "#78716c",
                  }}
                />
                <span className="text-xs text-[var(--color-ink-muted)] truncate">
                  {beneficiary.entity}
                </span>
                <div className="w-14 h-1 overflow-hidden bg-[var(--color-rule)]">
                  <div
                    className="h-full"
                    style={{
                      width: `${(beneficiary.confidence * 100).toFixed(0)}%`,
                      backgroundColor: PARTY_COLORS[beneficiary.entity] || "#78716c",
                    }}
                  />
                </div>
              </div>
            )}

            {gapCount > 0 && (
              <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[var(--color-accent-red)]">
                <EyeOff className="w-3 h-3" strokeWidth={2} />
                {gapCount} omisión{gapCount !== 1 ? "es" : ""}
              </span>
            )}
          </div>

          <ArrowUpRight
            className="w-5 h-5 shrink-0 text-[var(--color-ink-faint)] group-hover:text-[var(--color-masthead)] transition-colors"
            strokeWidth={1.5}
          />
        </div>
      </Link>
    </motion.article>
  );
}
