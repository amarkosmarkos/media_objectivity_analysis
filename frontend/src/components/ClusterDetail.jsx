import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Landmark } from "lucide-react";
import { PARTY_COLORS } from "../lib/constants";

export default function ClusterDetail({ cluster }) {
  const [expanded, setExpanded] = useState(false);
  const beneficiary = cluster.bias_analysis?.political_beneficiary;

  if (!beneficiary) {
    return (
      <div className="glass-card rounded-sm p-5">
        <p className="text-[15px] text-[var(--color-ink-muted)]">
          No se detectó beneficiario político para este evento.
        </p>
      </div>
    );
  }

  const partyColor = PARTY_COLORS[beneficiary.entity] || "#57534e";

  return (
    <div className="glass-card rounded-sm p-5">
      <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-ink-faint)] mb-4 flex items-center gap-2">
        <Landmark className="w-4 h-4 text-[var(--color-masthead)]" strokeWidth={1.5} />
        Beneficiario político
      </h3>

      <div className="flex flex-wrap items-baseline gap-3 mb-3">
        <span className="headline-display text-2xl font-semibold" style={{ color: partyColor }}>
          {beneficiary.entity}
        </span>
        <span className="text-xs text-[var(--color-ink-muted)] tabular-nums">
          {(beneficiary.confidence * 100).toFixed(0)}% confianza
        </span>
      </div>

      <div className="w-full h-2 overflow-hidden bg-[var(--color-rule)] mb-5">
        <motion.div
          className="h-full"
          style={{ backgroundColor: partyColor }}
          initial={{ width: 0 }}
          animate={{ width: `${beneficiary.confidence * 100}%` }}
          transition={{ duration: 0.85, ease: "easeOut" }}
        />
      </div>

      {beneficiary.sentiment_scores &&
        Object.keys(beneficiary.sentiment_scores).length > 0 && (
          <div className="space-y-2 mb-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--color-ink-faint)]">
              Sentimiento por medio
            </p>
            {Object.entries(beneficiary.sentiment_scores)
              .sort(([, a], [, b]) => b - a)
              .map(([newspaper, score]) => (
                <div key={newspaper} className="flex items-center gap-2 text-xs">
                  <span className="w-28 shrink-0 truncate text-[var(--color-ink-muted)]">
                    {newspaper}
                  </span>
                  <div className="flex-1 h-2 overflow-hidden bg-[var(--color-rule)]">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.abs(score) * 100}%`,
                        backgroundColor: score > 0 ? "var(--color-accent-green)" : "var(--color-accent-red)",
                        marginLeft: score < 0 ? "auto" : undefined,
                      }}
                    />
                  </div>
                  <span
                    className={`w-12 shrink-0 text-right font-mono tabular-nums ${
                      score > 0 ? "text-[var(--color-accent-green)]" : "text-[var(--color-accent-red)]"
                    }`}
                  >
                    {score > 0 ? "+" : ""}
                    {score.toFixed(2)}
                  </span>
                </div>
              ))}
          </div>
        )}

      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 text-xs font-semibold text-[var(--color-accent-editorial)] hover:underline underline-offset-4 w-full text-left"
      >
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
          strokeWidth={2}
        />
        {expanded ? "Ocultar" : "Ver"} razonamiento del modelo
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <p className="text-sm text-[var(--color-ink-muted)] mt-4 leading-relaxed border-t border-[var(--color-rule)] pt-4 italic">
              {beneficiary.reasoning}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
