import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { api } from "../lib/api";
import BiasMap from "../components/BiasMap";
import PartyMediaMatrix from "../components/PartyMediaMatrix";
import MethodologyNote from "../components/MethodologyNote";

export default function Newspapers() {
  const { data: biasData, isLoading: loadingMap } = useQuery({
    queryKey: ["bias-map"],
    queryFn: api.getBiasMap,
  });

  const { data: stats, isLoading: loadingStats } = useQuery({
    queryKey: ["newspapers"],
    queryFn: api.getNewspapers,
  });

  const { data: partyMatrix, isLoading: loadingMatrix } = useQuery({
    queryKey: ["party-media-matrix"],
    queryFn: api.getPartyMediaMatrix,
  });

  const isLoading = loadingMap || loadingStats || loadingMatrix;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] gap-3">
        <Loader2
          className="w-7 h-7 animate-spin text-[var(--color-accent-editorial)]"
          strokeWidth={1.75}
        />
        <span className="text-[var(--color-ink-muted)]">Componiendo el mapa de sesgo…</span>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45 }}>
      <header className="mb-10 pb-6 rule-double">
        <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-ink-faint)] mb-2">
          Análisis
        </p>
        <h1 className="headline-display text-3xl sm:text-4xl font-semibold text-[var(--color-ink)] tracking-tight">
          Mapa de sesgo por periódico
        </h1>
        <p className="text-[var(--color-ink-muted)] mt-3 max-w-2xl text-[17px] leading-relaxed">
          Posición ideológica inferida en el eje horizontal e intensidad media de sesgo en el
          vertical — calculado solo a partir de los titulares y metadatos del corpus.
        </p>
      </header>

      <div className="glass-card rounded-sm p-5 sm:p-8 mb-10">
        <BiasMap data={biasData || []} />
        <MethodologyNote title="Cómo se calcula este gráfico">
          <p>
            <strong>Eje horizontal — Posición ideológica:</strong> NO se asigna manualmente.
            Se calcula a partir de los datos: si un medio habla consistentemente bien de
            partidos de izquierda y mal de los de derecha, su posición se desplaza hacia la
            izquierda, y viceversa. La posición se obtiene ponderando el sentimiento de cada
            medio hacia cada partido por la posición conocida de ese partido en el espectro.
          </p>
          <p>
            <strong>Eje vertical — Intensidad de sesgo:</strong> Combina la magnitud del
            sentimiento medio (cuánto se desvía de la neutralidad) con la falta de diversidad
            en el framing. Un medio con sentimiento cercano a cero y alta diversidad de
            vocabulario aparece más abajo (menos sesgado).
          </p>
          <p>
            <strong>Tamaño del punto:</strong> Proporcional al volumen de titulares
            analizados de cada medio en el corpus actual.
          </p>
        </MethodologyNote>
      </div>

      <section className="glass-card rounded-sm p-5 sm:p-8 mb-10">
        <div className="mb-6 pb-4 border-b border-[var(--color-rule)]">
          <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-ink-faint)] mb-2">
            Matriz
          </p>
          <h2 className="headline-display text-xl sm:text-2xl font-semibold text-[var(--color-ink)] tracking-tight">
            Partidos y tono por medio
          </h2>
          <p className="text-[var(--color-ink-muted)] mt-2 max-w-2xl text-[15px] leading-relaxed">
            Promedio del sentimiento detectado en titulares que mencionan a cada formación: verde más
            favorable, rojo más crítico, gris neutro. Cada observación es un titular dentro de un cluster
            noticioso.
          </p>
        </div>
        <PartyMediaMatrix
          data={partyMatrix ?? { parties: [], newspapers: [], scores: [], counts: [] }}
        />
      </section>

      {stats && stats.length > 0 && (
        <section className="glass-card rounded-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--color-rule)] bg-[var(--color-paper)]">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-ink-faint)]">
              Cuadros
            </p>
            <h2 className="headline-display text-xl font-semibold text-[var(--color-ink)] mt-1">
              Estadísticas por medio
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[15px] border-collapse">
              <thead>
                <tr className="text-left border-b-2 border-[var(--color-rule-strong)]">
                  <th className="px-4 py-3 font-semibold text-[var(--color-ink)]">Periódico</th>
                  <th className="px-4 py-3 font-semibold text-[var(--color-ink)] text-center">
                    Titulares
                  </th>
                  <th className="px-4 py-3 font-semibold text-[var(--color-ink)] text-center">
                    Sentimiento medio
                  </th>
                  <th className="px-4 py-3 font-semibold text-[var(--color-ink)] text-center">
                    Partido más beneficiado
                  </th>
                  <th className="px-4 py-3 font-semibold text-[var(--color-ink)] text-center">
                    Diversidad framing
                  </th>
                  <th className="px-4 py-3 font-semibold text-[var(--color-ink)] text-center">
                    % Omisiones
                  </th>
                </tr>
              </thead>
              <tbody>
                {stats.map((s, i) => (
                  <motion.tr
                    key={s.newspaper}
                    className="border-b border-[var(--color-rule)] hover:bg-[var(--color-paper)]/90 transition-colors"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                  >
                    <td className="px-4 py-3.5 font-medium text-[var(--color-ink)]">
                      {s.newspaper}
                    </td>
                    <td className="px-4 py-3.5 text-center tabular-nums text-[var(--color-ink-muted)]">
                      {s.total_headlines}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <SentimentPill value={s.avg_sentiment} />
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="text-xs font-medium uppercase tracking-wide px-2 py-0.5 border border-[var(--color-rule)] bg-[var(--color-paper)] text-[var(--color-ink-muted)]">
                        {s.most_benefited_party || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center tabular-nums text-[var(--color-ink-muted)]">
                      {(s.avg_framing_diversity * 100).toFixed(0)}%
                    </td>
                    <td className="px-4 py-3.5 text-center tabular-nums text-[var(--color-ink-muted)]">
                      {(s.coverage_gap_pct * 100).toFixed(0)}%
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </motion.div>
  );
}

function SentimentPill({ value }) {
  const color =
    value > 0.05
      ? "text-[var(--color-accent-green)]"
      : value < -0.05
        ? "text-[var(--color-accent-red)]"
        : "text-[var(--color-ink-muted)]";
  return <span className={`font-mono text-sm tabular-nums ${color}`}>{value.toFixed(3)}</span>;
}
