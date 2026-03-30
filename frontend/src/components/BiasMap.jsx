import { useState } from "react";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ZAxis,
  ReferenceLine,
  Label,
  Cell,
} from "recharts";
import { colorForNewspaper } from "../lib/constants";

const GRID_STROKE = "#e2e0da";
const AXIS_STROKE = "#d4d2cc";
const AXIS_TICK = "#4a4844";
const REF_LINE = "rgba(18, 18, 18, 0.14)";
const FONT_AXIS = '"Source Serif 4", Georgia, "Times New Roman", serif';

export default function BiasMap({ data }) {
  const [active, setActive] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-16 text-[var(--color-ink-muted)]">
        Sin datos suficientes para el mapa de sesgo.
      </div>
    );
  }

  const maxSize = Math.max(...data.map((d) => d.size), 1);

  const chartData = data.map((d) => ({
    ...d,
    z: (d.size / maxSize) * 800 + 200,
  }));

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 text-[10px] font-ui uppercase tracking-[0.14em] text-[var(--color-ink-muted)]">
          <span>Izquierda</span>
          <div className="h-px w-28 sm:w-36 bg-gradient-to-r from-neutral-500 via-neutral-400 to-neutral-600" />
          <span>Derecha</span>
        </div>
        <p className="text-xs text-[var(--color-ink-faint)] font-body italic">
          Tamaño del punto = volumen de cobertura
        </p>
      </div>

      <ResponsiveContainer width="100%" height={480}>
        <ScatterChart margin={{ top: 20, right: 30, bottom: 44, left: 36 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
          <XAxis
            type="number"
            dataKey="x"
            domain={[-1, 1]}
            tick={{ fontSize: 11, fill: AXIS_TICK }}
            axisLine={{ stroke: AXIS_STROKE }}
            tickLine={false}
          >
            <Label
              value="Espectro ideológico inferido"
              position="bottom"
              offset={22}
              style={{ fontSize: 12, fill: AXIS_TICK, fontFamily: FONT_AXIS }}
            />
          </XAxis>
          <YAxis
            type="number"
            dataKey="y"
            domain={[0, 1]}
            tick={{ fontSize: 11, fill: AXIS_TICK }}
            axisLine={{ stroke: AXIS_STROKE }}
            tickLine={false}
          >
            <Label
              value="Intensidad de sesgo"
              angle={-90}
              position="insideLeft"
              offset={-6}
              style={{ fontSize: 12, fill: AXIS_TICK, fontFamily: FONT_AXIS }}
            />
          </YAxis>
          <ZAxis type="number" dataKey="z" range={[200, 1000]} />

          <ReferenceLine x={0} stroke={REF_LINE} strokeDasharray="4 4" />

          <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: "3 3", stroke: "#95938c" }} />

          <Scatter
            data={chartData}
            shape="circle"
            fill="#6b6b6b"
            onMouseEnter={(point) => {
              const name = point?.newspaper ?? point?.payload?.newspaper;
              if (name) setActive(name);
            }}
            onMouseLeave={() => setActive(null)}
          >
            {chartData.map((entry, idx) => {
              const c = colorForNewspaper(entry.newspaper);
              const hilite = active === entry.newspaper;
              return (
                <Cell
                  key={`${entry.newspaper}-${idx}`}
                  fill={c}
                  fillOpacity={hilite ? 1 : 0.9}
                  stroke={hilite ? "#121212" : c}
                  strokeWidth={hilite ? 2 : 0.65}
                />
              );
            })}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap justify-center gap-2 mt-6 pt-4 border-t border-[var(--color-rule)]">
        {data.map((d) => {
          const c = colorForNewspaper(d.newspaper);
          return (
            <button
              key={d.newspaper}
              type="button"
              className={`font-ui flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] px-2.5 py-1.5 border transition-colors ${
                active === d.newspaper
                  ? "border-[var(--color-rule-strong)] bg-[var(--color-paper)] text-[var(--color-ink)]"
                  : "border-[var(--color-rule)] bg-[var(--color-paper-elevated)] text-[var(--color-ink-muted)] hover:border-[var(--color-ink-faint)]"
              }`}
              onMouseEnter={() => setActive(d.newspaper)}
              onMouseLeave={() => setActive(null)}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c }} />
              {d.newspaper}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;

  return (
    <div className="rounded-sm p-3 text-xs min-w-[190px] bg-[var(--color-paper-elevated)] border border-[var(--color-rule)] shadow-lg">
      <p className="headline-display font-semibold text-[var(--color-ink)] mb-2">{d.newspaper}</p>
      <div className="space-y-1 text-[var(--color-ink-muted)]">
        <Row label="Posición ideológica" value={d.x.toFixed(3)} />
        <Row label="Intensidad de sesgo" value={d.y.toFixed(3)} />
        <Row label="Titulares" value={d.size} />
        <Row label="Partido más beneficiado" value={d.most_benefited_party || "—"} />
        <Row label="Score WCL medio" value={d.avg_wcl_score.toFixed(3)} />
        <Row label="% Omisiones" value={`${(d.coverage_gap_pct * 100).toFixed(0)}%`} />
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <span>{label}</span>
      <span className="text-[var(--color-ink)] font-mono tabular-nums shrink-0">{value}</span>
    </div>
  );
}
