"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
  BarChart3,
  Check,
  ClipboardList,
  History,
  Hourglass,
  Loader2,
  Minus,
  Pencil,
  Plus,
  Star,
  TriangleAlert,
} from "lucide-react";
import { saveStockSituation } from "@/services/api";
import { StockAnalysisDto, StockDossierDto, StockTrancheCode } from "@/types/coprod";
import AnimatedCounter from "../ui/animations/AnimatedCounter";
import CaptureButton from "../ui/capture/CaptureButton";
import { captureFileName } from "../ui/capture/saveImage";
import fa from "../failures/FailureAnalysis.module.css";
import {
  TRANCHE_COLORS,
  activityLabel,
  addDaysIso,
  buildStockInsights,
  dossierMeta,
  fmtDate,
  fmtDayMonth,
  fmtInt,
  fmtPct,
  fmtSigned,
  regionLabel,
  trancheRange,
} from "./stockTheme";
import styles from "./StockReport.module.css";

export interface TrancheFocus {
  code: StockTrancheCode;
  nonce: number;
}

interface StockReportSectionProps {
  data: StockAnalysisDto;
  isLoading: boolean;
  focus: TrancheFocus | null;
  onSituationSaved: (numInter: string, situation: string | null, updatedAt: string | null) => void;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const LIST_TRANCHES: StockTrancheCode[] = ["GT15", "GT30", "GT60"];

export default function StockReportSection({ data, isLoading, focus, onSituationSaved }: StockReportSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const insightsRef = useRef<HTMLElement | null>(null);
  const [showGt15, setShowGt15] = useState(false);

  const insights = useMemo(() => buildStockInsights(data), [data]);
  const hasData = data.totalStock > 0;
  const fileTag = (part: string) =>
    captureFileName(
      "STOCK",
      part,
      data.region,
      data.type,
      data.dateReference ? `REF-${fmtDate(data.dateReference).replace(/\//g, "")}` : null,
      data.societe
    );

  const backlog =
    data.backlogMoyen !== null && data.historique.length >= 2
      ? `Backlog moyen ${data.historique[0].label} → ${data.historique[data.historique.length - 1].label} : ${data.backlogMoyen.toLocaleString("fr-FR")} dossiers`
      : null;

  return (
    <section
      ref={sectionRef}
      id="suivi-non-clos"
      className={fa.section}
      aria-labelledby="stock-report-title"
      aria-busy={isLoading}
    >
      <header className={fa.sectionHeader}>
        <AnimatePresence>
          {isLoading && (
            <motion.span
              data-capture-ignore
              className={fa.progress}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-hidden="true"
            />
          )}
        </AnimatePresence>

        <div className={fa.sectionTop}>
          <div className={fa.sectionTitleBlock}>
            <span className={fa.sectionIcon}>
              <Hourglass size={18} />
            </span>
            <div>
              <span className={fa.kicker}>
                {activityLabel(data.type)} · {regionLabel(data.region)} · date repère {fmtDate(data.dateReference)}
                {data.societe ? ` · ${data.societe}` : ""}
              </span>
              <h2 id="stock-report-title" className={fa.sectionTitle}>
                Suivi hebdomadaire des non clos
              </h2>
              {backlog && <span className={styles.backlog}>{backlog}</span>}
            </div>
          </div>

          <div className={fa.headerActions}>
            {hasData && (
              <dl className={fa.summary}>
                <div>
                  <dt>Stock</dt>
                  <dd>
                    <AnimatedCounter value={data.totalStock} />
                  </dd>
                </div>
                <div>
                  <dt>&gt; 15 j</dt>
                  <dd className={fa.summaryAccent}>
                    <AnimatedCounter value={data.ancienneteSup15} />
                  </dd>
                </div>
                {data.ancienneteMoyenne !== null && (
                  <div>
                    <dt>Âge moyen</dt>
                    <dd>
                      <AnimatedCounter value={data.ancienneteMoyenne} decimals={1} suffix=" j" />
                    </dd>
                  </div>
                )}
              </dl>
            )}
            {hasData && (
              <CaptureButton targetRef={sectionRef} fileName={fileTag("RAPPORT")} label="Capturer le rapport" />
            )}
          </div>
        </div>
      </header>

      {!hasData ? (
        <div className={fa.emptyCard}>
          <ClipboardList size={22} />
          <span>Aucun dossier non clos pour cette sélection.</span>
        </div>
      ) : (
        <div className={isLoading ? fa.dimmed : fa.ready}>
          <div className={styles.grid}>
            <Reveal className={styles.cellAging}>
              <AgingCard data={data} fileName={fileTag("ANCIENNETE")} />
            </Reveal>
            <Reveal delay={0.06} className={styles.cellDetail}>
              <DetailCard
                data={data}
                fileName={fileTag("DETAIL-DOSSIERS")}
                showGt15={showGt15 || focus?.code === "GT15"}
                onToggleGt15={() => setShowGt15((v) => !v)}
                focus={focus}
                onSituationSaved={onSituationSaved}
              />
            </Reveal>
            <Reveal delay={0.1} className={styles.cellHistory}>
              <HistoryCard data={data} fileName={fileTag("EVOLUTION")} />
            </Reveal>
          </div>

          {insights.length > 0 && (
            <Reveal delay={0.14}>
              <aside ref={insightsRef} className={fa.insights} aria-label="À retenir">
                <div className={fa.insightsBadge}>
                  <motion.span
                    data-reveal
                    className={fa.insightsStar}
                    initial={{ rotate: -90, scale: 0.4 }}
                    whileInView={{ rotate: 0, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.2 }}
                  >
                    <Star size={16} fill="currentColor" />
                  </motion.span>
                  À retenir
                </div>
                <span className={fa.insightsCapture}>
                  <CaptureButton targetRef={insightsRef} fileName={fileTag("A-RETENIR")} />
                </span>
                <div className={styles.insightsBody}>
                  <ul className={fa.insightsList}>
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
                  {data.statuts.length > 0 && (
                    <div className={styles.statuts} aria-label="Répartition par statut">
                      <span className={styles.statutsLabel}>Statuts</span>
                      <motion.div
                        className={styles.statutBar}
                        aria-hidden="true"
                        initial="hidden"
                        whileInView="shown"
                        viewport={{ once: true }}
                      >
                        {data.statuts.map((s, i) => (
                          <motion.span
                            data-reveal
                            key={s.statut}
                            className={styles.statutSeg}
                            style={{ flexGrow: s.total, background: STATUT_COLORS[i % STATUT_COLORS.length] }}
                            variants={{ hidden: { scaleX: 0 }, shown: { scaleX: 1 } }}
                            transition={{ duration: 0.6, delay: 0.2 + i * 0.08, ease: EASE_OUT }}
                          />
                        ))}
                      </motion.div>
                      <ul className={styles.statutList}>
                        {data.statuts.map((s, i) => (
                          <li key={s.statut}>
                            <span className={styles.statutDot} style={{ background: STATUT_COLORS[i % STATUT_COLORS.length] }} />
                            {s.statut.toLowerCase()} <strong>{fmtInt(s.total)}</strong>
                            <em>{fmtPct(s.part)}</em>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </aside>
            </Reveal>
          )}
        </div>
      )}
    </section>
  );
}

const STATUT_COLORS = ["#be123c", "#f97316", "#64748b", "#0f766e", "#7c3aed", "#94a3b8"];

/** Apparition au scroll (une seule fois), transform + opacity uniquement. */
function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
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

function CardHeader({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <header className={fa.cardHeader}>
      <span className={fa.cardIcon}>{icon}</span>
      <h3>{title}</h3>
      {children && <span className={fa.cardHeaderExtra}>{children}</span>}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Répartition par ancienneté                                       */
/* ------------------------------------------------------------------ */

function AgingCard({ data, fileName }: { data: StockAnalysisDto; fileName: string }) {
  const ref = useRef<HTMLElement | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const chart = data.tranches.map((t) => ({ ...t, name: t.label }));
  const yMax = Math.max(...chart.map((t) => t.total), 1) * 1.2;

  return (
    <article ref={ref} className={fa.card}>
      <CardHeader icon={<BarChart3 size={15} />} title="Répartition par ancienneté">
        <CaptureButton targetRef={ref} fileName={fileName} tone="dark" />
      </CardHeader>
      <p className={fa.cardSub}>Nombre de dossiers</p>
      <div className={styles.agingChart}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chart}
            margin={{ top: 28, right: 8, bottom: 0, left: -18 }}
            onMouseMove={(s) => setActive(typeof s.activeTooltipIndex === "number" ? s.activeTooltipIndex : null)}
            onMouseLeave={() => setActive(null)}
          >
            <CartesianGrid vertical={false} stroke="#eef2f7" />
            <XAxis
              dataKey="name"
              tickLine={false}
              axisLine={{ stroke: "#e2e8f0" }}
              tick={{ fontSize: 13, fontWeight: 800, fill: "#334155" }}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, Math.ceil(yMax)]}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
            />
            <Tooltip cursor={{ fill: "rgba(225, 29, 72, 0.05)" }} content={<AgingTooltip />} />
            <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={64} animationDuration={700}>
              {chart.map((t, i) => (
                <Cell
                  key={t.code}
                  fill={TRANCHE_COLORS[t.code]}
                  fillOpacity={active === null || active === i ? 1 : 0.45}
                  style={{ transition: "fill-opacity 160ms ease" }}
                />
              ))}
              <LabelList dataKey="total" position="top" offset={8} className={styles.agingValue} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className={styles.agingFooter}>
        <strong>
          {fmtInt(data.premieresTranches)} dossiers dans les deux premières tranches
        </strong>
        <span>{fmtPct(data.partPremieresTranches)} du stock non clos</span>
      </div>
    </article>
  );
}

function AgingTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: StockAnalysisDto["tranches"][number] }>;
}) {
  const t = active && payload?.[0]?.payload;
  if (!t) return null;
  return (
    <div className={styles.tooltip}>
      <span className={styles.tooltipTitle} style={{ color: TRANCHE_COLORS[t.code] }}>
        {t.label} · {trancheRange(t.minJours, t.maxJours)}
      </span>
      <span>
        RACC <strong>{fmtInt(t.racc)}</strong> · SAV <strong>{fmtInt(t.sav)}</strong>
        {t.autres > 0 && (
          <>
            {" "}
            · autres <strong>{fmtInt(t.autres)}</strong>
          </>
        )}
      </span>
      <span>
        Total <strong>{fmtInt(t.total)}</strong> · {fmtPct(t.part)}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Détail et suivi des dossiers                                     */
/* ------------------------------------------------------------------ */

function DetailCard({
  data,
  fileName,
  showGt15,
  onToggleGt15,
  focus,
  onSituationSaved,
}: {
  data: StockAnalysisDto;
  fileName: string;
  showGt15: boolean;
  onToggleGt15: () => void;
  focus: TrancheFocus | null;
  onSituationSaved: StockReportSectionProps["onSituationSaved"];
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [hover, setHover] = useState<{ row: number; col: number } | null>(null);
  const tranches = data.tranches;
  const byCode = Object.fromEntries(tranches.map((t) => [t.code, t]));
  const gt15 = byCode.GT15?.total ?? 0;
  const situationDate = data.exportDate ?? (data.dateReference ? addDaysIso(data.dateReference, 1) : null);

  const rows: Array<{ key: string; label: string; values: number[]; total: number }> = [];
  if (data.type !== "SAV") rows.push({ key: "RACC", label: "RACC", values: tranches.map((t) => t.racc), total: data.totalRacc });
  if (data.type !== "RACC") rows.push({ key: "SAV", label: "SAV", values: tranches.map((t) => t.sav), total: data.totalSav });
  if (data.totalAutres > 0)
    rows.push({ key: "AUTRES", label: "Autres", values: tranches.map((t) => t.autres), total: data.totalAutres });

  const groups = LIST_TRANCHES.filter((c) => c !== "GT15" || showGt15).map((code) => ({
    code,
    tranche: byCode[code],
    items: data.dossiers.filter((d) => d.tranche === code),
  }));

  const dimmed = (r: number, c: number) => hover !== null && hover.row !== r && hover.col !== c;

  return (
    <article ref={ref} className={fa.card}>
      <CardHeader icon={<ClipboardList size={15} />} title="Détail et suivi des dossiers">
        <CaptureButton targetRef={ref} fileName={fileName} tone="dark" />
      </CardHeader>
      <p className={styles.detailSub}>
        Tranche &gt;30 j : <strong>{fmtInt(byCode.GT30?.total ?? 0)} dossiers</strong> · tranche &gt;60 j :{" "}
        <strong>{fmtInt(byCode.GT60?.total ?? 0)} dossiers</strong>
      </p>

      <div className={styles.matrixScroll}>
        <table className={styles.matrix} onMouseLeave={() => setHover(null)}>
          <thead>
            <tr>
              <th scope="col" className={styles.matrixFirst}>
                Activité
              </th>
              {tranches.map((t, c) => (
                <th key={t.code} scope="col" className={hover?.col === c ? styles.thActive : undefined}>
                  {t.label}
                </th>
              ))}
              <th scope="col">TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={row.key}>
                <th scope="row" className={styles.matrixFirst}>
                  {row.label}
                </th>
                {row.values.map((v, c) => {
                  const code = tranches[c].code;
                  return (
                    <td
                      key={code}
                      onMouseEnter={() => setHover({ row: r, col: c })}
                      className={[
                        code === "GT30" ? styles.cellGt30 : "",
                        code === "GT60" ? styles.cellGt60 : "",
                        dimmed(r, c) ? styles.cellDim : "",
                        hover?.row === r && hover?.col === c ? styles.cellFocus : "",
                      ].join(" ")}
                    >
                      {fmtInt(v)}
                    </td>
                  );
                })}
                <td className={styles.rowTotal}>{fmtInt(row.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className={styles.matrixFirst}>
                Total général
              </th>
              {tranches.map((t) => (
                <td key={t.code}>{fmtInt(t.total)}</td>
              ))}
              <td>{fmtInt(data.totalStock)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className={styles.groups}>
        {gt15 > 0 && (
          <button
            type="button"
            className={`${styles.gt15Toggle} ${showGt15 ? styles.gt15ToggleOn : ""}`}
            onClick={onToggleGt15}
            aria-pressed={showGt15}
            data-capture-ignore
          >
            {showGt15 ? <Minus size={13} /> : <Plus size={13} />}
            {showGt15 ? "Masquer" : "Afficher"} la tranche &gt;15 j ({fmtInt(gt15)})
          </button>
        )}

        <AnimatePresence initial={false}>
          {groups.map((g) => (
            <motion.div
              key={g.code}
              id={`dossiers-${g.code}`}
              className={styles.group}
              style={{ "--tranche": TRANCHE_COLORS[g.code] } as React.CSSProperties}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.32, ease: EASE_OUT }}
            >
              {focus?.code === g.code && <span key={focus.nonce} className={styles.flash} aria-hidden="true" data-capture-ignore />}
              <h4 className={styles.groupTitle}>
                Tranche {g.tranche?.label ?? g.code} · {fmtInt(g.items.length)} dossier
                {g.items.length > 1 ? "s" : ""}
              </h4>
              {g.items.length === 0 ? (
                <p className={styles.groupEmpty}>Aucun dossier dans cette tranche.</p>
              ) : (
                <table className={styles.dossiers}>
                  <thead>
                    <tr>
                      <th scope="col">Dossier</th>
                      <th scope="col" className={styles.ageCol}>
                        Âge
                      </th>
                      <th scope="col">Situation au {fmtDayMonth(situationDate)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((d, i) => (
                      <motion.tr
                        key={d.numInter ?? `row-${i}`}
                        layout="position"
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.25, delay: Math.min(i * 0.025, 0.3) }}
                      >
                        <th scope="row" title={d.commentaire ?? undefined}>
                          <span className={styles.numInter}>{d.numInter ?? "—"}</span>
                          <span className={styles.dossierMeta}>{dossierMeta(d)}</span>
                        </th>
                        <td className={styles.ageCol}>
                          <span className={styles.agePill}>{d.anciennete !== null ? `${fmtInt(d.anciennete)} j` : "—"}</span>
                        </td>
                        <td className={styles.situationCol}>
                          <SituationCell dossier={d} onSaved={onSituationSaved} />
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </article>
  );
}

/** Situation saisie à la main : clic pour éditer, Entrée pour enregistrer, Échap pour annuler. */
function SituationCell({
  dossier,
  onSaved,
}: {
  dossier: StockDossierDto;
  onSaved: StockReportSectionProps["onSituationSaved"];
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const cancelled = useRef(false);
  const busy = useRef(false);
  const num = dossier.numInter;

  const start = () => {
    if (!num) return;
    cancelled.current = false;
    setDraft(dossier.situation ?? "");
    setError(null);
    setEditing(true);
  };

  const commit = async () => {
    if (!num || cancelled.current || busy.current) return;
    const next = draft.replace(/\s+/g, " ").trim();
    if (next === (dossier.situation ?? "")) {
      setEditing(false);
      return;
    }
    busy.current = true;
    setStatus("saving");
    try {
      const res = await saveStockSituation(num, next);
      onSaved(num, res.situation, res.updatedAt);
      setEditing(false);
      setStatus("saved");
      window.setTimeout(() => setStatus("idle"), 1400);
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      busy.current = false;
    }
  };

  if (editing) {
    return (
      <div className={styles.situationEdit}>
        <input
          autoFocus
          className={`${styles.situationInput} ${status === "error" ? styles.situationInputError : ""}`}
          value={draft}
          maxLength={500}
          placeholder="Ex : mutation ko, cellule expertise, GEM…"
          aria-label={`Situation du dossier ${num}`}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void commit();
            } else if (e.key === "Escape") {
              cancelled.current = true;
              setEditing(false);
              setStatus("idle");
            }
          }}
          disabled={status === "saving"}
        />
        <span className={styles.situationState} data-capture-ignore aria-live="polite">
          {status === "saving" ? (
            <Loader2 size={13} className={styles.spin} />
          ) : status === "error" ? (
            <span className={styles.situationError} title={error ?? undefined}>
              <TriangleAlert size={13} /> Réessayer
            </span>
          ) : (
            <kbd>↵</kbd>
          )}
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`${styles.situationBtn} ${dossier.situation ? "" : styles.situationEmpty}`}
      onClick={start}
      disabled={!num}
      title={dossier.situationMaj ? `Modifiée le ${fmtDate(dossier.situationMaj)}` : "Ajouter une situation"}
    >
      {dossier.situation ? (
        <span className={styles.situationText}>{dossier.situation}</span>
      ) : (
        <>
          <span data-capture-ignore>Ajouter une situation…</span>
          <span className={styles.captureOnly}>{dossier.statut ? dossier.statut.toLowerCase() : "—"}</span>
        </>
      )}
      <span className={styles.situationIcon} data-capture-ignore aria-hidden="true">
        {status === "saved" ? <Check size={13} strokeWidth={3} /> : <Pencil size={12} />}
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Évolution du stock (une barre par injection)                     */
/* ------------------------------------------------------------------ */

function HistoryCard({ data, fileName }: { data: StockAnalysisDto; fileName: string }) {
  const ref = useRef<HTMLElement | null>(null);
  const points = data.historique;
  const enough = points.length >= 2;
  const delta = data.deltaPrecedent;

  return (
    <article ref={ref} className={fa.card}>
      <CardHeader icon={<History size={15} />} title="Évolution du stock non clos">
        {enough && <CaptureButton targetRef={ref} fileName={fileName} tone="dark" />}
      </CardHeader>
      {!enough ? (
        <div className={styles.historyEmpty}>
          <History size={20} />
          <span>
            Une seule injection pour l&apos;instant. Injectez l&apos;export « Non clos » de la semaine prochaine pour
            suivre l&apos;évolution du stock, des &gt;15 j et des &gt;30 j.
          </span>
        </div>
      ) : (
        <>
          <ul className={fa.legend}>
            <li>
              <span className={styles.swatch} style={{ background: "#b00012" }} /> RACC
            </li>
            <li>
              <span className={styles.swatch} style={{ background: "#f19aa2" }} /> SAV
            </li>
            <li>
              <span className={styles.swatchLine} style={{ background: TRANCHE_COLORS.GT15 }} /> &gt; 15 j
            </li>
            <li>
              <span className={styles.swatchLine} style={{ background: TRANCHE_COLORS.GT60 }} /> &gt; 30 j
            </li>
          </ul>
          <div className={styles.historyChart}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 24, right: 12, bottom: 0, left: -18 }}>
                <CartesianGrid vertical={false} stroke="#eef2f7" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tick={{ fontSize: 12, fontWeight: 800, fill: "#334155" }}
                />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <Tooltip cursor={{ fill: "rgba(225, 29, 72, 0.05)" }} content={<HistoryTooltip />} />
                <Bar dataKey="racc" stackId="s" fill="#b00012" maxBarSize={46} animationDuration={650} />
                <Bar dataKey="sav" stackId="s" fill="#f19aa2" radius={[6, 6, 0, 0]} maxBarSize={46} animationDuration={650}>
                  <LabelList dataKey="total" position="top" offset={8} className={styles.historyValue} />
                </Bar>
                <Line
                  dataKey="sup15"
                  stroke={TRANCHE_COLORS.GT15}
                  strokeWidth={2.5}
                  dot={{ r: 3.5, strokeWidth: 2, fill: "#fff" }}
                  animationDuration={650}
                  animationBegin={150}
                />
                <Line
                  dataKey="sup30"
                  stroke={TRANCHE_COLORS.GT60}
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, strokeWidth: 2, fill: "#fff" }}
                  animationDuration={650}
                  animationBegin={150}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className={fa.evolutionFooter}>
            {delta !== null && (
              <span
                className={`${fa.deltaPill} ${delta > 0 ? fa.deltaUp : delta < 0 ? fa.deltaDown : fa.deltaFlat}`}
              >
                {delta > 0 ? <ArrowUpRight size={15} /> : delta < 0 ? <ArrowDownRight size={15} /> : <Minus size={15} />}
                {fmtSigned(delta)} dossier{Math.abs(delta) > 1 ? "s" : ""} vs injection précédente
              </span>
            )}
            {data.backlogMoyen !== null && (
              <span>
                Backlog moyen sur {points.length} injections : <strong>{data.backlogMoyen.toLocaleString("fr-FR")}</strong>
              </span>
            )}
          </div>
        </>
      )}
    </article>
  );
}

function HistoryTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: StockAnalysisDto["historique"][number] }>;
}) {
  const p = active && payload?.[0]?.payload;
  if (!p) return null;
  return (
    <div className={styles.tooltip}>
      <span className={styles.tooltipTitle}>
        {p.label} · repère {fmtDate(p.dateReference)}
        {p.courant ? " · affiché" : ""}
      </span>
      <span>
        Stock <strong>{fmtInt(p.total)}</strong> · RACC {fmtInt(p.racc)} · SAV {fmtInt(p.sav)}
      </span>
      <span>
        &gt; 15 j <strong>{fmtInt(p.sup15)}</strong> · &gt; 30 j <strong>{fmtInt(p.sup30)}</strong>
      </span>
    </div>
  );
}
