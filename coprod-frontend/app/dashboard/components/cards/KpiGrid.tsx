"use client";

import { Check, Percent, Sigma, Star, TrendingUp } from "lucide-react";
import { KpiSummaryDto, TypeFilter } from "@/types/coprod";
import KpiCard from "./KpiCard";
import styles from "./KpiGrid.module.css";

interface KpiGridProps {
  kpis?: KpiSummaryDto | null;
  type: TypeFilter;
}

const DEFAULT_KPIS: KpiSummaryDto = {
  volumeTotal: 0,
  volumeOk: 0,
  tauxMoyen: 0,
  volumeMoyenSemaine: 0,
  volumeMax: 0,
  semaineMax: null,
  maxSemaine: null,
};

export default function KpiGrid({ kpis, type }: KpiGridProps) {
  const safeKpis = kpis ?? DEFAULT_KPIS;

  const tauxLabel =
    type === "SAV"
      ? "TAUX SAV MOYEN"
      : type === "RACC"
      ? "TAUX RACC MOYEN"
      : "TAUX GLOBAL MOYEN";

  const maxSubtitle = safeKpis.semaineMax
    ? `PIC DÉTECTÉ · S${safeKpis.semaineMax}`
    : "PIC HEBDOMADAIRE";

  const moySubtitle = safeKpis.maxSemaine
    ? `MOYENNE · S1 → S${safeKpis.maxSemaine}`
    : "INTERVENTIONS / SEM.";

  return (
    <section className={styles.grid} aria-label="Indicateurs clés COPROD">
      <KpiCard
        code="KPI-01"
        title="VOLUME TOTAL"
        value={safeKpis.volumeTotal}
        decimals={0}
        subtitle="INTERVENTIONS TOTALES"
        accent="crimson"
        icon={<Sigma size={20} strokeWidth={2.5} />}
        delay={0.02}
      />

      <KpiCard
        code="KPI-02"
        title="VOLUME OK"
        value={safeKpis.volumeOk}
        decimals={0}
        subtitle="CLÔTURE TERMINÉE"
        accent="emerald"
        icon={<Check size={20} strokeWidth={2.8} />}
        delay={0.06}
      />

      <KpiCard
        code="KPI-03"
        title={tauxLabel}
        value={safeKpis.tauxMoyen}
        decimals={1}
        suffix=" %"
        subtitle="TAUX GLOBAL PONDÉRÉ"
        accent="amber"
        icon={<Percent size={19} strokeWidth={2.6} />}
        delay={0.1}
      />

      <KpiCard
        code="KPI-04"
        title="VOLUME MOYEN / SEM."
        value={safeKpis.volumeMoyenSemaine}
        decimals={1}
        subtitle={moySubtitle}
        accent="cobalt"
        icon={<TrendingUp size={19} strokeWidth={2.5} />}
        delay={0.14}
      />

      <KpiCard
        code="KPI-05"
        title="VOLUME MAX"
        value={safeKpis.volumeMax}
        decimals={0}
        subtitle={maxSubtitle}
        accent="violet"
        icon={<Star size={19} strokeWidth={2.4} />}
        delay={0.18}
      />
    </section>
  );
}