import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2, ExternalLink } from "lucide-react";
import { api } from "../lib/api";
import { NEWSPAPER_COLORS } from "../lib/constants";
import SentimentBar from "../components/SentimentBar";
import FramingScore from "../components/FramingScore";
import ClusterDetail from "../components/ClusterDetail";
import MethodologyNote from "../components/MethodologyNote";

export default function Cluster() {
  const { id } = useParams();
  const { data: cluster, isLoading } = useQuery({
    queryKey: ["cluster", id],
    queryFn: () => api.getCluster(id),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2
          className="w-7 h-7 animate-spin text-[var(--color-accent-editorial)]"
          strokeWidth={1.75}
        />
      </div>
    );
  }

  if (!cluster) {
    return (
      <p className="text-center py-20 text-[var(--color-ink-muted)]">Evento no encontrado.</p>
    );
  }

  const ba = cluster.bias_analysis;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
    >
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-[var(--color-accent-editorial)] font-medium hover:underline underline-offset-4 mb-8"
      >
        <ArrowLeft className="w-4 h-4" strokeWidth={2} />
        Volver a la portada
      </Link>

      <header className="mb-8 pb-6 rule-double">
        <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-ink-faint)] mb-2">
          Crónica
        </p>
        <h1 className="headline-display text-2xl sm:text-3xl lg:text-4xl font-semibold text-[var(--color-ink)] leading-tight tracking-tight">
          {cluster.topic_summary}
        </h1>

        <div className="flex flex-wrap gap-2 mt-5">
          {cluster.headlines.map((h) => (
            <span
              key={h.id}
              className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 border border-[var(--color-rule)] bg-[var(--color-paper)]"
              style={{
                color: NEWSPAPER_COLORS[h.newspaper] || "var(--color-ink-muted)",
              }}
            >
              {h.newspaper}
            </span>
          ))}
          {ba.coverage_gap?.length > 0 && (
            <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 border border-red-200 bg-red-50 text-red-900">
              {ba.coverage_gap.length} sin cobertura
            </span>
          )}
        </div>

        <MethodologyNote title="Cómo detectamos este evento">
          <p>
            Cada titular se convierte en una representación numérica (vector de 768 dimensiones)
            usando un modelo de inteligencia artificial multilingüe (<em>paraphrase-multilingual-mpnet-base-v2</em>).
            Titulares que hablan del mismo tema tienen representaciones muy similares, aunque usen palabras distintas.
          </p>
          <p>
            Un algoritmo de agrupación llamado HDBSCAN detecta automáticamente qué titulares forman un evento,
            sin necesidad de decirle cuántos eventos buscar. Solo se conservan grupos donde al menos
            dos periódicos distintos cubren la noticia, y se verifica que la similitud interna del grupo
            supere un umbral mínimo para evitar agrupaciones espurias.
          </p>
        </MethodologyNote>
      </header>

      <div className="grid gap-8 lg:grid-cols-3 lg:gap-10">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="headline-display text-lg font-semibold text-[var(--color-ink)] border-b border-[var(--color-rule)] pb-2">
            Titulares por medio
          </h2>
          {cluster.headlines.map((h) => (
            <motion.div
              key={h.id}
              className="glass-card rounded-sm p-5 relative pl-6"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35 }}
            >
              <div
                className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-sm"
                style={{
                  backgroundColor: NEWSPAPER_COLORS[h.newspaper] || "var(--color-rule-strong)",
                }}
              />
              <div className="flex items-center justify-between gap-3 mb-3">
                <span
                  className="text-[10px] font-bold uppercase tracking-widest"
                  style={{
                    color: NEWSPAPER_COLORS[h.newspaper] || "var(--color-ink-muted)",
                  }}
                >
                  {h.newspaper}
                </span>
                <a
                  href={h.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--color-ink-faint)] hover:text-[var(--color-masthead)] transition-colors"
                  aria-label={`Abrir titular en ${h.newspaper}`}
                >
                  <ExternalLink className="w-4 h-4" strokeWidth={1.75} />
                </a>
              </div>
              <p className="headline-serif text-[19px] sm:text-[21px] leading-snug text-[var(--color-ink)]">
                <HighlightedTitle
                  title={h.title}
                  charged={ba.wcl_highlights?.[h.newspaper] || []}
                />
              </p>
            </motion.div>
          ))}

          {ba.coverage_gap?.length > 0 && (
            <div className="glass-card rounded-sm p-5 border-l-4 border-red-800 bg-red-50/80">
              <h3 className="headline-display text-sm font-semibold text-[var(--color-accent-red)] mb-3">
                Medios que no cubrieron este evento
              </h3>
              <div className="flex flex-wrap gap-2">
                {ba.coverage_gap.map((name) => (
                  <span
                    key={name}
                    className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 border border-[var(--color-rule)] bg-[var(--color-paper-elevated)] text-[var(--color-ink-muted)]"
                  >
                    {name}
                  </span>
                ))}
              </div>
              <MethodologyNote title="Sesgo por omisión">
                <p>
                  Un medio que sistemáticamente ignora eventos que afectan a un
                  partido político puede estar mostrando sesgo por omisión.
                  Este indicador registra qué medios no cubrieron cada evento
                  para detectar patrones de exclusión informativa.
                </p>
              </MethodologyNote>
            </div>
          )}
        </div>

        <aside className="space-y-5 lg:pt-1">
          <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-ink-faint)] px-0.5">
            Despacho de datos
          </div>
          <ClusterDetail cluster={cluster} />
          <MethodologyNote title="Cómo se determina el beneficiario">
            <p>
              Un modelo de lenguaje (GPT-4o) recibe los titulares del evento junto con
              los scores de sentimiento por partido y por medio. A partir de esos datos,
              determina qué actor político sale mejor parado en la cobertura agregada.
            </p>
            <p>
              El razonamiento completo del modelo se muestra siempre — la transparencia
              del proceso es fundamental para la credibilidad del análisis.
            </p>
          </MethodologyNote>

          <FramingScore score={ba.framing_diversity} />
          <MethodologyNote title="Qué mide la diversidad de framing">
            <p>
              Se compara el vocabulario que usa cada medio para describir el mismo evento.
              Las palabras con fuerte carga emocional (como «escándalo», «triunfo» o «fracaso»)
              se detectan y resaltan en los titulares.
            </p>
            <p>
              La puntuación se calcula midiendo la distancia de Jaccard entre los vocabularios
              de cada par de titulares: 0 significa que todos los medios usan exactamente
              las mismas palabras, 100 que sus enfoques son totalmente distintos.
            </p>
          </MethodologyNote>

          <SentimentBar entitySentiment={ba.entity_sentiment} />
          <MethodologyNote title="Cómo se mide el sentimiento">
            <p>
              Para cada titular, se detectan las entidades políticas mencionadas (partidos,
              políticos, instituciones) usando un modelo de reconocimiento de entidades
              entrenado en español (spaCy).
            </p>
            <p>
              Después, un segundo modelo de IA especializado en análisis de sentimiento
              en español (<em>pysentimiento</em>) clasifica el tono del titular como positivo,
              negativo o neutro. El score va de −1 (muy desfavorable) a +1 (muy favorable).
            </p>
            <p>
              Este proceso se repite para cada medio, permitiendo comparar cómo distintos
              periódicos cubren a la misma entidad política en el mismo evento.
            </p>
          </MethodologyNote>
        </aside>
      </div>
    </motion.div>
  );
}

function HighlightedTitle({ title, charged }) {
  if (!charged || charged.length === 0) return title;

  const pattern = new RegExp(
    `(${charged.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "gi",
  );
  const parts = title.split(pattern);

  return parts.map((part, i) => {
    const isCharged = charged.some((w) => w.toLowerCase() === part.toLowerCase());
    return isCharged ? (
      <mark
        key={i}
        className="bg-transparent text-[var(--color-accent-amber)] font-semibold underline decoration-dotted decoration-[var(--color-accent-amber)]/50 underline-offset-4"
      >
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    );
  });
}
