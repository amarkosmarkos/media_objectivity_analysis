import { Routes, Route, NavLink } from "react-router-dom";
import Home from "./pages/Home";
import Cluster from "./pages/Cluster";
import Newspapers from "./pages/Newspapers";

const navItems = [
  { to: "/", label: "Eventos", kicker: "Portada" },
  { to: "/newspapers", label: "Mapa de sesgo", kicker: "Análisis" },
];

function formatEditionDate() {
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 bg-[var(--color-paper-elevated)]/95 backdrop-blur-sm border-b border-[var(--color-rule)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-0">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--color-rule-strong)] pb-3">
            <div>
              <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--color-ink-muted)] mb-1.5">
                Edición · {formatEditionDate()}
              </p>
              <NavLink to="/" className="group block">
                <h1 className="headline-display text-3xl sm:text-[2.35rem] font-semibold tracking-[-0.02em] text-[var(--color-masthead)] leading-[1.08] group-hover:opacity-85 transition-opacity">
                  Objetividad medida
                </h1>
                <p className="text-sm text-[var(--color-ink-muted)] mt-2 max-w-xl leading-snug">
                  Evaluación matemática del sesgo en titulares: métricas reproducibles sobre el mismo
                  corpus, sin sustituir el juicio editorial.
                </p>
              </NavLink>
            </div>
            <div className="hidden sm:block text-right">
              <span className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--color-ink-faint)]">
                Prensa española
              </span>
              <p className="font-ui text-sm font-semibold text-[var(--color-ink)] mt-0.5 tracking-tight">
                Cuantificación
              </p>
            </div>
          </div>
          <div className="masthead-rule" aria-hidden />
          <nav className="flex gap-0 border-b border-[var(--color-rule)] -mb-px">
            {navItems.map(({ to, label, kicker }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `relative flex flex-col items-start px-4 py-3 sm:px-5 sm:py-3.5 text-sm transition-colors border-b-2 -mb-px ${
                    isActive
                      ? "border-[var(--color-masthead)] text-[var(--color-ink)] bg-white/75"
                      : "border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-black/[0.03]"
                  }`
                }
              >
                <span className="font-ui text-[9px] uppercase tracking-[0.14em] text-[var(--color-ink-faint)]">
                  {kicker}
                </span>
                <span className="font-medium">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-12">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cluster/:id" element={<Cluster />} />
          <Route path="/newspapers" element={<Newspapers />} />
        </Routes>
      </main>

      <footer className="rule-single mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 text-center text-xs text-[var(--color-ink-muted)] leading-relaxed">
          <span className="font-medium text-[var(--color-ink)]">Objetividad medida</span>
          <span className="mx-2 text-[var(--color-rule)]">·</span>
          Evaluación automatizada y cuantificable de cobertura y tono en titulares. Los valores
          dependen del modelo y del corpus; no reemplazan la lectura humana del contexto.
        </div>
      </footer>
    </div>
  );
}
