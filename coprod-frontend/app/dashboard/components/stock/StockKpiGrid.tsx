"use client";

import { AlertOctagon, AlertTriangle, Sigma } from "lucide-react";
import { StockAnalysisDto } from "@/types/coprod";
import KpiCard from "../cards/KpiCard";
import gridStyles from "../cards/KpiGrid.module.css";
import { fmtPct, fmtSigned } from "./stockTheme";
import styles from "./StockReport.module.css";

interface StockKpiGridProps {
  data: StockAnalysisDto;
}

/** Les 5 indicateurs du cahier : stock, RACC, SAV, ancienneté > 15 j et > 30 j */
export default function StockKpiGrid({ data }: StockKpiGridProps) {
  const previous =
    data.deltaPrecedent !== null && data.historique.length >= 2
      ? data.historique[data.historique.length - 2]?.label
      : null;

  const stockSubtitle =
    data.deltaPrecedent !== null
      ? `DOSSIERS · ${fmtSigned(data.deltaPrecedent)} VS ${previous ?? "PRÉC."}`
      : "DOSSIERS NON CLÔTURÉS";

  return (
    <section className={gridStyles.grid} aria-label="Indicateurs du stock non clos">
      <KpiCard
        title="STOCK NON CLOS"
        value={data.totalStock}
        subtitle={stockSubtitle}
        accent="crimson"
        icon={<Sigma size={20} strokeWidth={2.6} />}
        delay={0.02}
      />
      <KpiCard
        title="RACCORDEMENT"
        value={data.totalRacc}
        subtitle={`${fmtPct(data.partRacc)} DU STOCK`}
        accent="cobalt"
        icon={<span className={styles.letterIcon}>R</span>}
        delay={0.06}
      />
      <KpiCard
        title="SAV"
        value={data.totalSav}
        subtitle={`${fmtPct(data.partSav)} DU STOCK`}
        accent="emerald"
        icon={<span className={styles.letterIcon}>S</span>}
        delay={0.1}
      />
      <KpiCard
        title="ANCIENNETÉ > 15 J"
        value={data.ancienneteSup15}
        subtitle={`${fmtPct(data.partSup15)} DU STOCK`}
        accent="amber"
        icon={<AlertTriangle size={19} strokeWidth={2.5} />}
        delay={0.14}
      />
      <KpiCard
        title="ANCIENNETÉ > 30 J"
        value={data.ancienneteSup30}
        subtitle={`${fmtPct(data.partSup30)} DU STOCK`}
        accent="violet"
        icon={<AlertOctagon size={19} strokeWidth={2.5} />}
        delay={0.18}
      />
    </section>
  );
}
