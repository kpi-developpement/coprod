"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
  Building2,
  CalendarRange,
  Filter,
  Flame,
  Layers,
  Minus,
  RotateCcw,
  ShieldAlert,
  Star,
  TrendingUp,
  X,
} from "lucide-react";
import { FailureAnalysisDto, TypeFilter } from "@/types/coprod";
import AnimatedCounter from "../ui/animations/AnimatedCounter";
import CaptureButton from "../ui/capture/CaptureButton";
import { captureFileName } from "../ui/capture/saveImage";
import {
  DEFAULT_PERIOD,
  FailurePeriod,
  HEAT_LEGEND,
  PERIOD_PRESETS,
  PORTEUR_KEY_BY_LABEL,
  activityLabel,
  buildInsights,
  fmtInt,
  fmtPct,
  heatLevel,
  periodKey,
  porteurColor,
  selectedWeeksFor,
  weekRange,
} from "./failureTheme";
import styles from "./FailureAnalysis.module.css";

interface FailureAnalysisSectionProps {
  data: FailureAnalysisDto;
  type: TypeFilter;
  period: FailurePeriod;
  onPeriodChange: (period: FailurePeriod) => void;
  societe: string | null;
  onSocieteChange: (societe: string | null) => void;
  isLoading: boolean;
}

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export default function FailureAnalysisSection({
  data,
  type,
  period,
  onPeriodChange,
  societe,
  onSocieteChange,
  isLoading,
}: FailureAnalysisSectionProps) {
  const [porteurFilter, setPorteurFilter] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const insightsRef = useRef<HTMLElement | null>(null);
  const fileTag = (part: string) =>
    captureFileName(
      "ECHECS",
      part,
      data.region,
      data.type,
      data.semaines.length > 0 ? `S${data.semaines[0]}-S${data.semaines[data.semaines.length - 1]}` : null,
      societe
    );
  const insights = useMemo(() => buildInsights(data), [data]);
  const hasData = data.weekly.length > 0;
  const wide = data.semaines.length > 4;

  // Le filtre porteur n'a de sens que si le porteur existe dans les données courantes
  const activePorteur =
    porteurFilter && data.porteurs.some((p) => p.porteur === porteurFilter) ? porteurFilter : null;

  const isDefault =
    periodKey(period) === periodKey(DEFAULT_PERIOD) && !societe && !activePorteur;

  const resetAll = () => {
    onPeriodChange(DEFAULT_PERIOD);
    onSocieteChange(null);
    setPorteurFilter(null);
  };

  return (
    <section
      ref={sectionRef}
      id="analyse-echecs"
      className={styles.section}
      aria-labelledby="failure-title"
      aria-busy={isLoading}
    >
      <header className={styles.sectionHeader}>
        <AnimatePresence>
          {isLoading && (
            <motion.span
              data-capture-ignore
              className={styles.progress}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-hidden="true"
            />
          )}
        </AnimatePresence>

        <div className={styles.sectionTop}>
          <div className={styles.sectionTitleBlock}>
            <span className={styles.sectionIcon}>
              <ShieldAlert size={18} />
            </span>
            <div>
              <span className={styles.kicker}>
                {activityLabel(type)} · {weekRange(data.semaines)}
                {societe ? ` · ${societe}` : ""}
              </span>
              <h2 id="failure-title" className={styles.sectionTitle}>
                Analyse des échecs
              </h2>
            </div>
          </div>

          <div className={styles.headerActions}>
          {hasData && (
            <dl className={styles.summary}>
              <div>
                <dt>Interventions</dt>
                <dd>
                  <AnimatedCounter value={data.totalInterventions} />
                </dd>
              </div>
              <div>
                <dt>Échecs</dt>
                <dd className={styles.summaryAccent}>
                  <AnimatedCounter value={data.totalEchecs} />
                </dd>
              </div>
              <div>
                <dt>Taux global</dt>
                <dd>
                  <AnimatedCounter value={data.tauxGlobal} decimals={1} suffix=" %" />
                </dd>
              </div>
            </dl>
          )}
          {hasData && (
            <CaptureButton targetRef={sectionRef} fileName={fileTag("RAPPORT")} label="Capturer le rapport" />
          )}
          </div>
        </div>

        <FilterBar
          data={data}
          period={period}
          onPeriodChange={onPeriodChange}
          societe={societe}
          onSocieteChange={onSocieteChange}
          activePorteur={activePorteur}
          onClearPorteur={() => setPorteurFilter(null)}
          canReset={!isDefault}
          onReset={resetAll}
        />
      </header>

      {!hasData ? (
        <motion.div
          className={styles.emptyCard}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <CalendarRange size={22} />
          <span>Aucune donnée d&apos;échec pour cette sélection.</span>
          {!isDefault && (
            <button type="button" className={styles.linkBtn} onClick={resetAll}>
              Revenir aux 2 dernières semaines
            </button>
          )}
        </motion.div>
      ) : (
        <div className={isLoading ? styles.dimmed : styles.ready}>
          <div className={wide ? styles.gridWide : styles.grid}>
            <Reveal delay={0} className={styles.cellEvolution}>
              <WeeklyFailureCard data={data} type={type} fileName={fileTag("EVOLUTION")} />
            </Reveal>
            <Reveal delay={0.06} className={styles.cellPorteur}>
              <PorteurCard
                data={data}
                fileName={fileTag("PORTEURS")}
                active={activePorteur}
                onToggle={(p) => setPorteurFilter((cur) => (cur === p ? null : p))}
              />
            </Reveal>
            <Reveal delay={0.12} className={styles.cellCodes}>
              <TopCodesCard
                data={data}
                fileName={fileTag("TOP-CODES")}
                activePorteur={activePorteur}
                onClearPorteur={() => setPorteurFilter(null)}
              />
            </Reveal>
          </div>

          {insights.length > 0 && (
            <Reveal delay={0.16}>
              <aside ref={insightsRef} className={styles.insights} aria-label="À retenir">
                <div className={styles.insightsBadge}>
                  <motion.span
                    data-reveal
                    className={styles.insightsStar}
                    initial={{ rotate: -90, scale: 0.4 }}
                    whileInView={{ rotate: 0, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.2 }}
                  >
                    <Star size={16} fill="currentColor" />
                  </motion.span>
                  À retenir
                </div>
                <span className={styles.insightsCapture}>
                  <CaptureButton targetRef={insightsRef} fileName={fileTag("A-RETENIR")} />
                </span>
                <ul className={styles.insightsList}>
                  {insights.map((ins, i) => (
                    <motion.li
                      data-reveal
                      key={`${ins.highlight}-${ins.text}`}
                      initial={{ opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.4, delay: 0.25 + i * 0.08, ease: EASE_OUT }}
                    >
                      <strong>{ins.highlight}</strong> {ins.text}
                    </motion.li>
                  ))}
                </ul>
              </aside>
            </Reveal>
          )}
        </div>
      )}
    </section>
  );
}

/** Apparition au scroll (une seule fois), transform + opacity uniquement. */
function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      data-reveal
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Barre de filtres : période, semaines, société, porteur              */
/* ------------------------------------------------------------------ */

function FilterBar({
  data,
  period,
  onPeriodChange,
  societe,
  onSocieteChange,
  activePorteur,
  onClearPorteur,
  canReset,
  onReset,
}: {
  data: FailureAnalysisDto;
  period: FailurePeriod;
  onPeriodChange: (p: FailurePeriod) => void;
  societe: string | null;
  onSocieteChange: (s: string | null) => void;
  activePorteur: string | null;
  onClearPorteur: () => void;
  canReset: boolean;
  onReset: () => void;
}) {
  const available = data.semainesDisponibles;
  const selected = selectedWeeksFor(period, available);
  const selectedSet = new Set(selected);
  const lastClicked = useRef<number | null>(null);
  const [shakeWeek, setShakeWeek] = useState<number | null>(null);
  const activeKey = periodKey(period);
  const porteurLabel = data.porteurs.find((p) => p.porteur === activePorteur)?.label;

  const handleWeekClick = (week: number, shiftKey: boolean) => {
    // Shift + clic : sélection d'une plage depuis la dernière semaine cliquée
    if (shiftKey && lastClicked.current !== null) {
      const [a, b] = [lastClicked.current, week].sort((x, y) => x - y);
      onPeriodChange({ mode: "custom", semaines: available.filter((w) => w >= a && w <= b) });
      lastClicked.current = week;
      return;
    }
    lastClicked.current = week;
    const next = selectedSet.has(week)
      ? selected.filter((w) => w !== week)
      : [...selected, week].sort((x, y) => x - y);
    if (next.length === 0) {
      // Au moins une semaine : petite secousse au lieu d'un état vide
      setShakeWeek(week);
      window.setTimeout(() => setShakeWeek(null), 400);
      return;
    }
    onPeriodChange({ mode: "custom", semaines: next });
  };

  return (
    <div className={styles.filterBar} data-capture-ignore>
      <div className={styles.filterRow}>
        <span className={styles.filterLabel}>
          <CalendarRange size={13} /> Période
        </span>
        <div className={styles.segmented} role="radiogroup" aria-label="Période analysée">
          {PERIOD_PRESETS.map((p) => {
            const active = activeKey === p.key;
            return (
              <motion.button
                key={p.key}
                type="button"
                role="radio"
                aria-checked={active}
                whileTap={{ scale: 0.94 }}
                className={active ? styles.segmentActive : styles.segment}
                onClick={() => onPeriodChange(p.period)}
              >
                {active && (
                  <motion.span layoutId="failurePeriodPill" className={styles.segmentPill} transition={SPRING} />
                )}
                <span className={styles.segmentText}>{p.label}</span>
              </motion.button>
            );
          })}
          <AnimatePresence initial={false}>
            {activeKey === "custom" && (
              <motion.span
                key="custom"
                className={styles.segmentActive}
                role="radio"
                aria-checked
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
              >
                <motion.span layoutId="failurePeriodPill" className={styles.segmentPill} transition={SPRING} />
                <span className={styles.segmentText}>Perso · {selected.length}</span>
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <label className={styles.selectWrap}>
          <Building2 size={14} className={styles.selectIcon} />
          <span className="sr-only">Société</span>
          <select
            className={styles.select}
            value={societe ?? ""}
            onChange={(e) => onSocieteChange(e.target.value || null)}
            aria-label="Filtrer par société"
          >
            <option value="">Toutes les sociétés</option>
            {data.societesDisponibles.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <div className={styles.filterSpacer} />

        <AnimatePresence initial={false}>
          {porteurLabel && (
            <motion.button
              key="porteur-chip"
              type="button"
              className={styles.activeChip}
              onClick={onClearPorteur}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              whileTap={{ scale: 0.94 }}
              aria-label={`Retirer le filtre porteur ${porteurLabel}`}
            >
              <Filter size={12} /> {porteurLabel} <X size={12} />
            </motion.button>
          )}
          {canReset && (
            <motion.button
              key="reset"
              type="button"
              className={styles.resetBtn}
              onClick={onReset}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              whileTap={{ scale: 0.94 }}
            >
              <motion.span whileHover={{ rotate: -180 }} transition={{ duration: 0.4 }} className={styles.resetIcon}>
                <RotateCcw size={13} />
              </motion.span>
              Réinitialiser
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {available.length > 0 && (
        <div className={styles.weekStrip} role="group" aria-label="Semaines (Maj + clic pour une plage)">
          {available.map((w) => {
            const on = selectedSet.has(w);
            return (
              <motion.button
                key={w}
                type="button"
                aria-pressed={on}
                title={`S${w} — clic : ajouter/retirer · Maj + clic : plage`}
                className={on ? styles.weekChipOn : styles.weekChip}
                onClick={(e) => handleWeekClick(w, e.shiftKey)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.9 }}
                animate={shakeWeek === w ? { x: [0, -4, 4, -3, 3, 0] } : { x: 0 }}
                transition={shakeWeek === w ? { duration: 0.35 } : SPRING}
              >
                S{w}
              </motion.button>
            );
          })}
          <span className={styles.weekHint}>Maj + clic = plage</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Évolution hebdomadaire                                           */
/* ------------------------------------------------------------------ */

function WeeklyFailureCard({
  data,
  type,
  fileName,
}: {
  data: FailureAnalysisDto;
  type: TypeFilter;
  fileName: string;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const chartData = data.weekly;
  const dense = chartData.length > 6;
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
    <article ref={cardRef} className={styles.card}>
      <CardHeader icon={<TrendingUp size={16} />} title="Évolution hebdomadaire">
        <CaptureButton targetRef={cardRef} fileName={fileName} tone="dark" />
      </CardHeader>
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
              interval={0}
              tick={{ fill: "#475569", fontSize: dense ? 10 : 12, fontWeight: 700 }}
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
              cursor={{ fill: "rgba(225,29,72,0.06)", radius: 8 }}
              contentStyle={{
                borderRadius: 12,
                border: "1px solid rgba(225,29,72,0.18)",
                boxShadow: "0 12px 30px rgba(15,23,42,0.12)",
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
              animationDuration={700}
              animationEasing="ease-out"
              activeBar={{ fill: "#d9c8ad" }}
            >
              {!dense && <LabelList dataKey="interventions" position="top" className={styles.barLabel} />}
            </Bar>
            <Bar
              yAxisId="vol"
              dataKey="echecs"
              name="Échecs"
              fill="#be123c"
              radius={[6, 6, 0, 0]}
              maxBarSize={46}
              animationDuration={700}
              animationBegin={120}
              animationEasing="ease-out"
              activeBar={{ fill: "#e11d48" }}
            >
              {!dense && <LabelList dataKey="echecs" position="top" className={styles.barLabelFail} />}
            </Bar>
            <Line
              yAxisId="rate"
              type="monotone"
              dataKey="tauxEchec"
              name="Taux d'échec"
              stroke="#9f1239"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#9f1239", stroke: "#fff", strokeWidth: 2 }}
              activeDot={{ r: 6, fill: "#e11d48", stroke: "#fff", strokeWidth: 2 }}
              animationDuration={650}
              animationBegin={150}
            >
              <LabelList
                dataKey="tauxEchec"
                position="top"
                offset={10}
                formatter={(v) => fmtPct(Number(v))}
                className={dense ? styles.rateLabelSmall : styles.rateLabel}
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
          <motion.span
            key={`${delta}`}
            className={`${styles.deltaPill} ${deltaClass}`}
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.3 }}
          >
            <DeltaIcon size={14} />
            {data.weekly[0].label} → {data.weekly[data.weekly.length - 1].label} :{" "}
            {delta > 0 ? "+" : ""}
            {delta.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} pt
          </motion.span>
        )}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Répartition par porteur (cliquable = filtre du tableau)          */
/* ------------------------------------------------------------------ */

function PorteurCard({
  data,
  fileName,
  active,
  onToggle,
}: {
  data: FailureAnalysisDto;
  fileName: string;
  active: string | null;
  onToggle: (porteur: string) => void;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const max = Math.max(...data.porteurs.map((p) => p.total), 1);

  return (
    <article ref={cardRef} className={styles.card}>
      <CardHeader icon={<Layers size={16} />} title="Répartition par porteur">
        <CaptureButton targetRef={cardRef} fileName={fileName} tone="dark" />
      </CardHeader>

      <ul className={styles.porteurList}>
        {data.porteurs.map((p, i) => {
          const color = porteurColor(p.porteur);
          const isActive = active === p.porteur;
          const isMuted = active !== null && !isActive;
          return (
            <li key={p.porteur}>
              <motion.button
                type="button"
                className={`${styles.porteurRow} ${isActive ? styles.porteurRowActive : ""} ${
                  isMuted ? styles.porteurRowMuted : ""
                }`}
                style={{ "--porteur": color } as React.CSSProperties}
                aria-pressed={isActive}
                title={`Codes : ${p.codes.join(", ") || "—"} — cliquer pour filtrer le tableau`}
                onClick={() => onToggle(p.porteur)}
                whileTap={{ scale: 0.98 }}
              >
                <span className={styles.porteurHead}>
                  <span className={i === 0 ? styles.porteurNameTop : styles.porteurName}>{p.label}</span>
                  <span className={styles.porteurCodes}>{p.codes.join(" · ")}</span>
                </span>
                <span className={styles.porteurBarRow}>
                  <span className={styles.porteurTrack}>
                    <motion.span
                      className={styles.porteurBar}
                      style={{ background: color }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.max(0.015, p.total / max) }}
                      transition={{ duration: 0.8, delay: 0.1 + i * 0.06, ease: EASE_OUT }}
                    />
                  </span>
                  <span className={styles.porteurValue}>
                    <AnimatedCounter value={p.total} />
                  </span>
                  <span className={styles.porteurPart} style={{ color }}>
                    {fmtPct(p.part)}
                  </span>
                </span>
              </motion.button>
            </li>
          );
        })}
      </ul>

      <div className={styles.totalBlock}>
        <span className={styles.totalShine} aria-hidden="true" data-capture-ignore />
        <span className={styles.totalLabel}>Volume total d&apos;échecs</span>
        <span className={styles.totalValue}>
          <AnimatedCounter value={data.totalEchecs} durationMs={900} />
        </span>
        <span className={styles.totalSub}>Sur les semaines {weekRange(data.semaines)}</span>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Top codes échecs (tableau croisé, survol en croix)               */
/* ------------------------------------------------------------------ */

function TopCodesCard({
  data,
  fileName,
  activePorteur,
  onClearPorteur,
}: {
  data: FailureAnalysisDto;
  fileName: string;
  activePorteur: string | null;
  onClearPorteur: () => void;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const [hover, setHover] = useState<{ row: string; col: number } | null>(null);
  const porteurLabel = data.porteurs.find((p) => p.porteur === activePorteur)?.label ?? null;

  // Filtre porteur : on repart du détail complet (les codes rangés dans AUTRES réapparaissent)
  const rows = useMemo(() => {
    if (!porteurLabel) return data.topCodes;
    return data.detailCodes.filter((c) => c.porteur === porteurLabel);
  }, [data.topCodes, data.detailCodes, porteurLabel]);

  const maxCell = Math.max(0, ...data.topCodes.flatMap((c) => c.parSemaine));
  const top3 = new Set(data.topCodes.filter((c) => !c.autres).slice(0, 3).map((c) => c.code));
  const columnTotals = data.semaines.map((_, i) => rows.reduce((acc, c) => acc + (c.parSemaine[i] ?? 0), 0));
  const grandTotal = columnTotals.reduce((a, b) => a + b, 0);
  const grandPart = data.totalEchecs > 0 ? (grandTotal * 100) / data.totalEchecs : 0;

  const cellState = (row: string, col: number) => {
    if (!hover) return "";
    if (hover.row === row && hover.col === col) return styles.cellFocus;
    if (hover.row === row || hover.col === col) return "";
    return styles.cellDim;
  };

  return (
    <article ref={cardRef} className={styles.card}>
      <CardHeader icon={<Flame size={16} />} title="Top codes échecs">
        <AnimatePresence>
          {porteurLabel && (
            <motion.button
              type="button"
              className={styles.headerChip}
              onClick={onClearPorteur}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              {porteurLabel} <X size={12} />
            </motion.button>
          )}
        </AnimatePresence>
        <CaptureButton targetRef={cardRef} fileName={fileName} tone="dark" />
      </CardHeader>

      <div className={styles.tableScroll} data-capture-expand onMouseLeave={() => setHover(null)}>
        <table className={styles.codesTable}>
          <thead>
            <tr>
              <th scope="col" className={styles.thCode}>Code</th>
              {data.semaines.map((s, i) => (
                <th key={s} scope="col" className={hover?.col === i ? styles.thActive : undefined}>
                  S{s}
                </th>
              ))}
              <th scope="col">Total</th>
              <th scope="col">Part</th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false} mode="popLayout">
              {rows.map((c, idx) => {
                const isTop = top3.has(c.code);
                const porteurKey = c.porteur ? PORTEUR_KEY_BY_LABEL[c.porteur] : null;
                const tooltip = c.autres
                  ? `Regroupe : ${c.codesInclus.join(", ")}`
                  : [c.libelle, c.porteur ? `Porteur : ${c.porteur}` : null].filter(Boolean).join(" — ");
                return (
                  <motion.tr
                    key={c.code}
                    layout
                    className={isTop ? styles.rowTop : undefined}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.3, delay: Math.min(idx * 0.025, 0.25), ease: EASE_OUT }}
                  >
                    <th scope="row" className={styles.codeCell} title={tooltip}>
                      <span className={styles.codeInner}>
                        <span
                          className={styles.codeDot}
                          style={{ background: c.autres ? "#cbd5e1" : porteurColor(porteurKey) }}
                        />
                        <span className={styles.codeText}>
                          <span className={styles.codeLabel}>{c.label}</span>
                          {c.libelle && <span className={styles.codeMeta}>{c.autres ? c.libelle : c.porteur}</span>}
                        </span>
                      </span>
                    </th>
                    {c.parSemaine.map((v, i) => (
                      <td
                        key={data.semaines[i]}
                        className={`${styles.heatCell} ${styles[`heat_${heatLevel(v, maxCell)}`]} ${cellState(c.code, i)}`}
                        onMouseEnter={() => setHover({ row: c.code, col: i })}
                        title={`${c.label} · S${data.semaines[i]} : ${v} échec${v > 1 ? "s" : ""}`}
                      >
                        {fmtInt(v)}
                      </td>
                    ))}
                    <td className={styles.totalCell}>{fmtInt(c.total)}</td>
                    <td className={styles.partCell}>{fmtPct(c.part)}</td>
                  </motion.tr>
                );
              })}
            </AnimatePresence>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{porteurLabel ? `Total ${porteurLabel}` : "Total"}</th>
              {columnTotals.map((t, i) => (
                <td key={data.semaines[i]}>{fmtInt(t)}</td>
              ))}
              <td>{fmtInt(grandTotal)}</td>
              <td>{fmtPct(Math.round(grandPart * 10) / 10)}</td>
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

function CardHeader({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <header className={styles.cardHeader}>
      <span className={styles.cardIcon}>{icon}</span>
      <h3>{title}</h3>
      {children && <span className={styles.cardHeaderExtra}>{children}</span>}
    </header>
  );
}
