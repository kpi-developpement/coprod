"use client";

import { useMemo } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  Flame,
  Layers,
  Minus,
  ShieldAlert,
  Star,
  TrendingUp,
} from "lucide-react";
import { FailureAnalysisDto, TypeFilter } from "@/types/coprod";
import SlideUp from "../ui/animations/SlideUp";
import {
  HEAT_LEGEND,
  PORTEUR_KEY_BY_LABEL,
  activityLabel,
  buildInsights,
  fmtInt,
  fmtPct,
  heatLevel,
  porteurColor,
  weekRange,
} from "./failureTheme";
import styles from "./FailureAnalysis.module.css";

interface FailureAnalysisSectionProps {
  data: FailureAnalysisDto;
  type: TypeFilter;
  weeks: number;
  onWeeksChange: (weeks: number) => void;
  isLoading: boolean;
}

const WEEK_OPTIONS = [2, 4, 6, 8];

export default function FailureAnalysisSection({
  data,
  type,
  weeks,
  onWeeksChange,
  isLoading,
}: FailureAnalysisSectionProps) {
  const range = weekRange(data.semaines);
  const insights = useMemo(() => buildInsights(data), [data]);
  const hasData = data.weekly.length > 0;

  return (
    <section className={styles.section} aria-labelledby="failure-title">
      <header className={styles.sectionHeader}>
        <div className={styles.sectionTitleBlock}>
          <span className={styles.sectionIcon}>
            <ShieldAlert size={18} />
          </span>
          <div>
            <span className={styles.kicker}>
              {activityLabel(type)} · {range}
            </span>
            <h2 id="failure-title" className={styles.sectionTitle}>
              Analyse des échecs
            </h2>
          </div>
        </div>

        <div className={styles.headerRight}>
          {hasData && (
            <dl className={styles.summary}>
              <div>
                <dt>Interventions</dt>
                <dd>{fmtInt(data.totalInterventions)}</dd>
              </div>
              <div>
                <dt>Échecs</dt>
                <dd className={styles.summaryAccent}>{fmtInt(data.totalEchecs)}</dd>
              </div>
              <div>
                <dt>Taux global</dt>
                <dd>{fmtPct(data.tauxGlobal)}</dd>
              </div>
            </dl>
          )}
          <div className={styles.segmented} role="radiogroup" aria-label="Période analysée">
            {WEEK_OPTIONS.map((w) => (
              <button
                key={w}
                type="button"
                role="radio"
                aria-checked={weeks === w}
                className={weeks === w ? styles.segmentActive : styles.segment}
                onClick={() => onWeeksChange(w)}
              >
                {w} sem.
              </button>
            ))}
          </div>
        </div>
      </header>

      {!hasData ? (
        <div className={styles.emptyCard}>
          Aucune donnée d&apos;échec pour ce périmètre.
        </div>
      ) : (
        <div className={isLoading ? styles.dimmed : undefined}>
          <div className={styles.grid}>
            <SlideUp delay={0.02} className={styles.cellEvolution}>
              <WeeklyFailureCard data={data} type={type} />
            </SlideUp>
            <SlideUp delay={0.07} className={styles.cellPorteur}>
              <PorteurCard data={data} />
            </SlideUp>
            <SlideUp delay={0.12} className={styles.cellCodes}>
              <TopCodesCard data={data} />
            </SlideUp>
          </div>

          {insights.length > 0 && (
            <SlideUp delay={0.16}>
              <aside className={styles.insights} aria-label="À retenir">
                <div className={styles.insightsBadge}>
                  <span className={styles.insightsStar}>
                    <Star size={16} fill="currentColor" />
                  </span>
                  À retenir
                </div>
                <ul className={styles.insightsList}>
                  {insights.map((ins) => (
                    <li key={ins.highlight}>
                      <strong>{ins.highlight}</strong> {ins.text}
                    </li>
                  ))}
                </ul>
              </aside>
            </SlideUp>
          )}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Évolution hebdomadaire                                           */
/* ------------------------------------------------------------------ */

function WeeklyFailureCard({ data, type }: { data: FailureAnalysisDto; type: TypeFilter }) {
  const chartData = data.weekly;
  const maxVolume = Math.max(...chartData.map((w) => w.interventions), 1);
  // Barres dans les ~2/3 bas, courbe du taux au-dessus (pas de chevauchement des étiquettes)
  const yMax = Math.ceil((maxVolume * 1.55) / 100) * 100;
  const maxRate = Math.max(...chartData.map((w) => w.tauxEchec), 1);
  const rateMax = Math.min(100, Math.ceil((maxRate * 1.2) / 10) * 10);
  const delta = data.deltaPoints;

  const DeltaIcon = delta === null || delta === 0 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  const deltaClass =
    delta === null || delta === 0 ? styles.deltaFlat : delta > 0 ? styles.deltaUp : styles.deltaDown;

  return (
    <article className={styles.card}>
      <CardHeader icon={<TrendingUp size={16} />} title="Évolution hebdomadaire" />
      <p className={styles.cardSub}>
        {activityLabel(type)} · {weekRange(data.semaines)}
      </p>

      <ul className={styles.legend}>
        <li><span className={styles.swatchVolume} />Interventions</li>
        <li><span className={styles.swatchFail} />Échecs</li>
        <li><span className={styles.swatchLine} />Taux d&apos;échec</li>
      </ul>

      <div className={styles.chartBox}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 28, right: 4, left: -14, bottom: 0 }} barGap={4}>
            <CartesianGrid vertical={false} stroke="rgba(15,23,42,0.06)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#475569", fontSize: 12, fontWeight: 700 }}
            />
            <YAxis
              yAxisId="vol"
              domain={[0, yMax]}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              width={44}
            />
            <YAxis
              yAxisId="rate"
              orientation="right"
              domain={[0, rateMax]}
              tickFormatter={(v: number) => `${v}%`}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#be123c", fontSize: 11 }}
              width={40}
            />
            <Tooltip
              cursor={{ fill: "rgba(225,29,72,0.05)" }}
              contentStyle={{
                borderRadius: 12,
                border: "1px solid rgba(225,29,72,0.18)",
                boxShadow: "0 12px 30px rgba(15,23,42,0.1)",
                fontSize: 12,
              }}
              formatter={(value, name) =>
                name === "Taux d'échec" ? fmtPct(Number(value)) : fmtInt(Number(value))
              }
            />
            <Bar
              yAxisId="vol"
              dataKey="interventions"
              name="Interventions"
              fill="#e7dccb"
              radius={[6, 6, 0, 0]}
              maxBarSize={46}
              isAnimationActive={false}
            >
              <LabelList dataKey="interventions" position="top" className={styles.barLabel} />
            </Bar>
            <Bar
              yAxisId="vol"
              dataKey="echecs"
              name="Échecs"
              fill="#be123c"
              radius={[6, 6, 0, 0]}
              maxBarSize={46}
              isAnimationActive={false}
            >
              <LabelList dataKey="echecs" position="top" className={styles.barLabelFail} />
            </Bar>
            <Line
              yAxisId="rate"
              type="monotone"
              dataKey="tauxEchec"
              name="Taux d'échec"
              stroke="#9f1239"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#9f1239", stroke: "#fff", strokeWidth: 2 }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="tauxEchec"
                position="top"
                offset={10}
                formatter={(v) => fmtPct(Number(v))}
                className={styles.rateLabel}
              />
            </Line>
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className={styles.evolutionFooter}>
        <span>
          {fmtInt(data.totalInterventions)} interventions · taux global {fmtPct(data.tauxGlobal)}
        </span>
        {delta !== null && (
          <span className={`${styles.deltaPill} ${deltaClass}`}>
            <DeltaIcon size={14} />
            {data.weekly[0].label} → {data.weekly[data.weekly.length - 1].label} :{" "}
            {delta > 0 ? "+" : ""}
            {delta.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} pt
          </span>
        )}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Répartition par porteur                                          */
/* ------------------------------------------------------------------ */

function PorteurCard({ data }: { data: FailureAnalysisDto }) {
  const max = Math.max(...data.porteurs.map((p) => p.total), 1);

  return (
    <article className={styles.card}>
      <CardHeader icon={<Layers size={16} />} title="Répartition par porteur" />

      <ul className={styles.porteurList}>
        {data.porteurs.map((p, i) => {
          const color = porteurColor(p.porteur);
          return (
            <li key={p.porteur} className={styles.porteurRow} title={`Codes : ${p.codes.join(", ") || "—"}`}>
              <div className={styles.porteurHead}>
                <span className={i === 0 ? styles.porteurNameTop : styles.porteurName}>{p.label}</span>
                <span className={styles.porteurCodes}>{p.codes.join(" · ")}</span>
              </div>
              <div className={styles.porteurBarRow}>
                <div className={styles.porteurTrack}>
                  <div
                    className={styles.porteurBar}
                    style={{ width: `${Math.max(1.5, (p.total / max) * 100)}%`, background: color }}
                  />
                </div>
                <span className={styles.porteurValue}>{fmtInt(p.total)}</span>
                <span className={styles.porteurPart} style={{ color }}>
                  {fmtPct(p.part)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      <div className={styles.totalBlock}>
        <span className={styles.totalLabel}>Volume total d&apos;échecs</span>
        <span className={styles.totalValue}>{fmtInt(data.totalEchecs)}</span>
        <span className={styles.totalSub}>Sur les semaines {weekRange(data.semaines)}</span>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Top codes échecs (tableau croisé)                                */
/* ------------------------------------------------------------------ */

function TopCodesCard({ data }: { data: FailureAnalysisDto }) {
  const maxCell = Math.max(0, ...data.topCodes.flatMap((c) => c.parSemaine));
  const top3 = new Set(data.topCodes.filter((c) => !c.autres).slice(0, 3).map((c) => c.code));
  const columnTotals = data.semaines.map((_, i) =>
    data.topCodes.reduce((acc, c) => acc + (c.parSemaine[i] ?? 0), 0)
  );
  const grandTotal = columnTotals.reduce((a, b) => a + b, 0);

  return (
    <article className={styles.card}>
      <CardHeader icon={<Flame size={16} />} title="Top codes échecs" />

      <div className={styles.tableScroll}>
        <table className={styles.codesTable}>
          <thead>
            <tr>
              <th scope="col" className={styles.thCode}>Code</th>
              {data.semaines.map((s) => (
                <th key={s} scope="col">S{s}</th>
              ))}
              <th scope="col">Total</th>
              <th scope="col">Part</th>
            </tr>
          </thead>
          <tbody>
            {data.topCodes.map((c) => {
              const isTop = top3.has(c.code);
              const porteurKey = c.porteur ? PORTEUR_KEY_BY_LABEL[c.porteur] : null;
              const tooltip = c.autres
                ? `Regroupe : ${c.codesInclus.join(", ")}`
                : [c.libelle, c.porteur ? `Porteur : ${c.porteur}` : null].filter(Boolean).join(" — ");
              return (
                <tr key={c.code} className={isTop ? styles.rowTop : undefined}>
                  <th scope="row" className={styles.codeCell} title={tooltip}>
                    <span
                      className={styles.codeDot}
                      style={{ background: c.autres ? "#cbd5e1" : porteurColor(porteurKey) }}
                    />
                    <span className={styles.codeText}>
                      <span className={styles.codeLabel}>{c.label}</span>
                      {!c.autres && c.porteur && (
                        <span className={styles.codeMeta}>{c.porteur}</span>
                      )}
                    </span>
                  </th>
                  {c.parSemaine.map((v, i) => (
                    <td key={data.semaines[i]} className={`${styles.heatCell} ${styles[`heat_${heatLevel(v, maxCell)}`]}`}>
                      {fmtInt(v)}
                    </td>
                  ))}
                  <td className={styles.totalCell}>{fmtInt(c.total)}</td>
                  <td className={styles.partCell}>{fmtPct(c.part)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              {columnTotals.map((t, i) => (
                <td key={data.semaines[i]}>{fmtInt(t)}</td>
              ))}
              <td>{fmtInt(grandTotal)}</td>
              <td>100 %</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <ul className={styles.heatLegend}>
        {HEAT_LEGEND.map((h) => (
          <li key={h.level}>
            <span className={`${styles.heatSwatch} ${styles[`heat_${h.level}`]}`} />
            {h.label}
          </li>
        ))}
      </ul>
    </article>
  );
}

function CardHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <header className={styles.cardHeader}>
      <span className={styles.cardIcon}>{icon}</span>
      <h3>{title}</h3>
    </header>
  );
}
