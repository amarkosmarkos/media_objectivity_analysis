import { useMemo, useState, useRef, useEffect } from "react";
import { PARTY_COLORS } from "../lib/constants";
import MethodologyNote from "./MethodologyNote";

/** Raw scale: sentiment in [-1, 1]. Normalized: deviation from row mean, typically smaller range. */
function cellVisual(score, normalized) {
  if (score == null || Number.isNaN(score)) {
    return {
      bg: "var(--color-paper)",
      fg: "var(--color-ink-faint)",
      label: "—",
    };
  }

  const neutral = normalized ? 0.02 : 0.04;
  if (Math.abs(score) < neutral) {
    return {
      bg: "#ebeae8",
      fg: "var(--color-ink-muted)",
      label: score.toFixed(2),
    };
  }

  const span = normalized ? 0.22 : 1 - neutral;
  const strength = Math.min((Math.abs(score) - neutral) / span, 1);
  const alphaPct = Math.round((0.14 + strength * 0.52) * 100);

  if (score > 0) {
    return {
      bg: `color-mix(in srgb, rgb(22, 101, 52) ${alphaPct}%, white)`,
      fg: "#14532d",
      label: score.toFixed(2),
    };
  }
  return {
    bg: `color-mix(in srgb, rgb(153, 27, 27) ${alphaPct}%, white)`,
    fg: "#450a0a",
    label: score.toFixed(2),
  };
}

function normalizeByPartyRow(scores) {
  return scores.map((row) => {
    const nums = row.filter((v) => v != null && !Number.isNaN(v));
    if (nums.length < 2) {
      return row.map((v) => v);
    }
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    return row.map((v) =>
      v == null || Number.isNaN(v) ? v : Math.round((v - mean) * 10000) / 10000,
    );
  });
}

/** @param {{ parties: string[]; newspapers: string[]; scores: (number|null)[][]; counts: (number|null)[][] }} data */
export default function PartyMediaMatrix({ data }) {
  const { parties, newspapers, scores, counts } = data;
  const [normalized, setNormalized] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const infoWrapRef = useRef(null);

  const displayScores = useMemo(
    () => (normalized ? normalizeByPartyRow(scores) : scores),
    [scores, normalized],
  );

  useEffect(() => {
    if (!infoOpen) return;
    const onDown = (e) => {
      if (infoWrapRef.current && !infoWrapRef.current.contains(e.target)) {
        setInfoOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [infoOpen]);

  if (!parties?.length || !newspapers?.length) {
    return (
      <div className="text-center py-12 text-[var(--color-ink-muted)] text-sm">
        Aún no hay suficientes menciones cruzadas partido × medio en el corpus para pintar esta matriz.
      </div>
    );
  }

  const swatch = {
    red: { background: "color-mix(in srgb, rgb(153, 27, 27) 38%, white)" },
    mid: { background: "#ebeae8" },
    green: { background: "color-mix(in srgb, rgb(22, 101, 52) 38%, white)" },
  };

  const negLabel = normalized ? "Más duro que la media" : "Crítico";
  const posLabel = normalized ? "Más suave que la media" : "Favorable";
  const neuLabel = normalized ? "Cerca del promedio" : "Neutro";

  return (
    <div className="space-y-3">
      <div ref={infoWrapRef} className="relative flex flex-wrap items-center gap-2">
        <span className="font-ui text-[10px] uppercase tracking-wider text-[var(--color-ink-faint)]">
          Escala
        </span>
        <div
          className="inline-flex rounded-sm border border-[var(--color-rule)] p-px bg-[var(--color-paper-elevated)]"
          role="group"
          aria-label="Modo de escala"
        >
          <button
            type="button"
            onClick={() => setNormalized(false)}
            className={`font-ui rounded-[2px] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide transition-colors ${
              !normalized
                ? "bg-[var(--color-ink)] text-[var(--color-paper-elevated)]"
                : "text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            }`}
          >
            Bruto
          </button>
          <button
            type="button"
            onClick={() => setNormalized(true)}
            className={`font-ui rounded-[2px] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide transition-colors ${
              normalized
                ? "bg-[var(--color-ink)] text-[var(--color-paper-elevated)]"
                : "text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            }`}
          >
            Relativo
          </button>
        </div>
        <button
          type="button"
          aria-expanded={infoOpen}
          aria-label={infoOpen ? "Cerrar ayuda de escala" : "Ayuda sobre bruto y relativo"}
          onClick={() => setInfoOpen((o) => !o)}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--color-rule)] bg-[var(--color-paper-elevated)] text-[10px] font-serif font-semibold italic leading-none text-[var(--color-ink-muted)] hover:border-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"
        >
          i
        </button>

        {infoOpen && (
          <div className="absolute left-0 top-[calc(100%+6px)] z-30 w-[min(100%,18rem)] rounded-sm border border-[var(--color-rule)] bg-[var(--color-paper-elevated)] px-2.5 py-2 text-[11px] leading-snug text-[var(--color-ink-muted)] shadow-sm">
            <p className="text-[var(--color-ink)]">
              <strong className="font-semibold">Bruto:</strong> media del modelo; el titular suele ir cargado
              de crítica y todo tiende al rojo.
            </p>
            <p className="mt-1.5">
              <strong className="font-semibold text-[var(--color-ink)]">Relativo:</strong> en cada partido se
              resta la media de la fila: ves quién se desvía del tono conjunto. Si solo hay un medio con
              dato, no se recalibra.
            </p>
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-sm border border-[var(--color-rule)] bg-[var(--color-paper-elevated)]">
        <table className="w-full border-collapse text-[11px] min-w-[640px]">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 bg-[var(--color-paper-elevated)] border-b-2 border-r border-[var(--color-rule)] px-2 py-2 text-left font-ui uppercase tracking-wider text-[var(--color-ink-faint)] w-[7.5rem] sm:w-28">
                Partido
              </th>
              {newspapers.map((np) => (
                <th
                  key={np}
                  className="border-b-2 border-[var(--color-rule-strong)] px-1 py-2 text-center font-medium text-[var(--color-ink)] align-bottom leading-tight max-w-[4.25rem]"
                >
                  <span className="inline-block max-w-[3.8rem] hyphens-auto">{np}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {parties.map((party, ri) => {
              const row = scores[ri] ?? [];
              const drow = displayScores[ri] ?? [];
              const crow = counts[ri] ?? [];
              const dot = PARTY_COLORS[party];
              return (
                <tr key={party} className="border-b border-[var(--color-rule)] last:border-b-0">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-[var(--color-paper-elevated)] border-r border-[var(--color-rule)] px-2 py-1.5 text-left font-semibold text-[var(--color-ink)] whitespace-nowrap shadow-[2px_0_6px_-2px_rgba(0,0,0,0.06)]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {dot && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0 ring-1 ring-[var(--color-rule)]"
                          style={{ backgroundColor: dot }}
                        />
                      )}
                      {party}
                    </span>
                  </th>
                  {newspapers.map((_, ci) => {
                    const raw = row[ci];
                    const display = drow[ci];
                    const n = crow[ci];
                    const v = cellVisual(display, normalized);
                    let title;
                    if (raw == null) {
                      title = `${party} · ${newspapers[ci]}: sin datos`;
                    } else if (normalized && raw != null && display != null) {
                      title = `${party} · ${newspapers[ci]}: relativo al partido ${display} (bruto ${raw}, n=${n})`;
                    } else {
                      title = `${party} · ${newspapers[ci]}: sentimiento medio ${raw} (n=${n} observaciones)`;
                    }
                    return (
                      <td key={ci} title={title} className="p-0.5 align-middle text-center">
                        <div
                          className="rounded-[2px] min-h-[2rem] sm:min-h-[2.25rem] flex items-center justify-center font-mono tabular-nums font-medium"
                          style={{ background: v.bg, color: v.fg }}
                        >
                          {v.label}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 text-[10px] text-[var(--color-ink-muted)]">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-ui uppercase tracking-wide text-[var(--color-ink-faint)] shrink-0">
            Leyenda ({normalized ? "relativa" : "bruta"})
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1">
              <span
                className="w-4 h-2.5 rounded-[2px] border border-[var(--color-rule)]"
                style={swatch.red}
              />
              {negLabel}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="w-4 h-2.5 rounded-[2px] border border-[var(--color-rule)]"
                style={swatch.mid}
              />
              {neuLabel}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="w-4 h-2.5 rounded-[2px] border border-[var(--color-rule)]"
                style={swatch.green}
              />
              {posLabel}
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--color-ink-faint)]">
              <span className="w-4 h-2.5 rounded-[2px] border border-dashed border-[var(--color-rule)] bg-[var(--color-paper)]" />
              Sin datos
            </span>
          </div>
        </div>
        <p className="italic max-w-md leading-snug text-[var(--color-ink-faint)]">
          {normalized
            ? "Desviación respecto a la media del partido en la fila."
            : "Sentimiento medio en titulares con mención."}
        </p>
      </div>

      <MethodologyNote title="Metodología de la matriz">
        <p>
          Sentimiento por titular (pysentimiento), agregado por cluster.{" "}
          <strong>Rojo</strong> / <strong>verde</strong> = tono más negativo o más positivo hacia el actor;
          vacío = casi sin cobertura en el corpus.
        </p>
      </MethodologyNote>
    </div>
  );
}
