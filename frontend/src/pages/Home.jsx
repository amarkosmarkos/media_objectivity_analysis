import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import ClusterCard from "../components/ClusterCard";
import { Loader2, AlertTriangle } from "lucide-react";

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

export default function Home() {
  const { data: clusters, isLoading, error } = useQuery({
    queryKey: ["clusters"],
    queryFn: api.getClusters,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] gap-3">
        <Loader2
          className="w-7 h-7 animate-spin text-[var(--color-accent-editorial)]"
          strokeWidth={1.75}
        />
        <span className="text-[var(--color-ink-muted)]">Cargando la portada…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4 paper-panel rounded-sm px-8 py-10 max-w-lg mx-auto text-center">
        <AlertTriangle className="w-10 h-10 text-[var(--color-accent-amber)]" strokeWidth={1.25} />
        <p className="text-[var(--color-ink-muted)]">
          No se pudieron cargar los datos. Verifica que el backend esté corriendo.
        </p>
      </div>
    );
  }

  if (!clusters?.length) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Loader2
          className="w-7 h-7 animate-spin text-[var(--color-accent-editorial)]"
          strokeWidth={1.75}
        />
        <p className="text-[var(--color-ink-muted)]">
          Aún no hay datos. El primer análisis se ejecutará pronto…
        </p>
      </div>
    );
  }

  return (
    <div>
      <header className="mb-10 pb-6 rule-double">
        <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-ink-faint)] mb-2">
          Portada
        </p>
        <h2 className="headline-display text-3xl sm:text-4xl font-semibold text-[var(--color-ink)] tracking-tight">
          Eventos noticiosos
        </h2>
        <p className="text-[var(--color-ink-muted)] mt-3 max-w-2xl text-[17px] leading-relaxed">
          <span className="font-semibold text-[var(--color-ink)] tabular-nums">{clusters.length}</span>
          &nbsp;historias agrupadas por similitud semántica — el mismo hecho, distintos titulares.
        </p>
      </header>

      <motion.div
        className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        variants={container}
        initial="hidden"
        animate="show"
      >
        {clusters.map((cluster) => (
          <ClusterCard key={cluster.id} cluster={cluster} />
        ))}
      </motion.div>
    </div>
  );
}
