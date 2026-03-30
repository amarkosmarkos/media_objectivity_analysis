import { PARTY_COLORS } from "../lib/constants";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
  Cell,
} from "recharts";

const CHART_GRID = "#d6d0c4";
const CHART_AXIS = "#5e5a52";
const CHART_AXIS_SOFT = "#8a857a";
const TOOLTIP_BG = "#fdfbf7";
const TOOLTIP_BORDER = "#c9c2b4";

export default function SentimentBar({ entitySentiment }) {
  if (!entitySentiment || Object.keys(entitySentiment).length === 0) {
    return (
      <div className="glass-card rounded-sm p-5">
        <p className="text-[15px] text-[var(--color-ink-muted)]">
          Sin datos de sentimiento disponibles.
        </p>
      </div>
    );
  }

  const rows = [];
  for (const [newspaper, parties] of Object.entries(entitySentiment)) {
    for (const [party, score] of Object.entries(parties)) {
      rows.push({ newspaper, party, score });
    }
  }

  const parties = [...new Set(rows.map((r) => r.party))];

  return (
    <div className="glass-card rounded-sm p-5">
      <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-ink-faint)] mb-5">
        Sentimiento por entidad × medio
      </h3>

      <div className="space-y-5">
        {parties.map((party) => {
          const partyRows = rows
            .filter((r) => r.party === party)
            .sort((a, b) => b.score - a.score);

          return (
            <div key={party}>
              <div className="flex items-center gap-2 mb-2">
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: PARTY_COLORS[party] || "#78716c" }}
                />
                <span className="text-xs font-semibold text-[var(--color-ink)]">{party}</span>
              </div>

              <ResponsiveContainer width="100%" height={partyRows.length * 28 + 20}>
                <BarChart
                  data={partyRows}
                  layout="vertical"
                  margin={{ top: 0, right: 10, bottom: 0, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[-1, 1]}
                    tick={{ fontSize: 10, fill: CHART_AXIS }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="newspaper"
                    tick={{ fontSize: 10, fill: CHART_AXIS_SOFT }}
                    width={90}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: TOOLTIP_BG,
                      border: `1px solid ${TOOLTIP_BORDER}`,
                      borderRadius: "4px",
                      fontSize: "12px",
                      color: "#1a1816",
                      boxShadow: "0 8px 24px rgba(26,24,22,0.08)",
                    }}
                    formatter={(v) => [v.toFixed(3), "Sentimiento"]}
                  />
                  <ReferenceLine x={0} stroke={CHART_AXIS} strokeOpacity={0.35} />
                  <Bar dataKey="score" radius={[0, 3, 3, 0]} barSize={14}>
                    {partyRows.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={entry.score >= 0 ? "#166534" : "#991b1b"}
                        fillOpacity={0.85}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          );
        })}
      </div>
    </div>
  );
}
