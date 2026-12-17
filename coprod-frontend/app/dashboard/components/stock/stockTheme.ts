import {
  StockAnalysisDto,
  StockDossierDto,
  StockRegionFilter,
  StockTrancheCode,
  TypeFilter,
} from "@/types/coprod";
import { fmtInt, fmtPct } from "../failures/failureTheme";

export { fmtInt, fmtPct };

/** Couleurs du cahier « Suivi hebdomadaire des non clos » (du plus récent au plus ancien) */
export const TRANCHE_COLORS: Record<StockTrancheCode, string> = {
  LT5: "#dc5a66",
  GT5: "#b00012",
  GT15: "#ff5a00",
  GT30: "#c0202f",
  GT60: "#7f0010",
  SANS_DATE: "#94a3b8",
};

/** Plage de jours lisible : « 0 – 5 j », « 61 j et + » */
export const trancheRange = (min: number | null, max: number | null) => {
  if (min === null) return "date de RDV absente";
  if (max === null) return `${min} j et +`;
  return `${min} – ${max} j`;
};

export const STOCK_REGIONS = [
  { value: "ALL", label: "TOUS", code: "974·976", variant: "obsidian" },
  { value: "REUNION", label: "LA RÉUNION", code: "974", variant: "crimson" },
  { value: "MAYOTTE", label: "MAYOTTE", code: "976", variant: "amber" },
] as const satisfies ReadonlyArray<{
  value: StockRegionFilter;
  label: string;
  code: string;
  variant: "crimson" | "amber" | "obsidian";
}>;

export const ROCKET_STOCK_REGIONS = [
  { value: "ALL", code: "Tous", label: "Tous territoires" },
  { value: "REUNION", code: "974", label: "La Réunion" },
  { value: "MAYOTTE", code: "976", label: "Mayotte" },
] as const satisfies ReadonlyArray<{ value: StockRegionFilter; code: string; label: string }>;

export const regionLabel = (region: string) =>
  region === "REUNION" ? "La Réunion" : region === "MAYOTTE" ? "Mayotte" : "Réunion & Mayotte";

export const activityLabel = (type: TypeFilter | string) =>
  type === "RACC" ? "Raccordement" : type === "SAV" ? "SAV" : "RACC + SAV";

/** "2026-12-02" -> "02/12" (sans passer par Date : pas de décalage de fuseau) */
export const fmtDayMonth = (iso: string | null | undefined) => {
  if (!iso) return "--/--";
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}`;
};

export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "--/--/----";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};

/** Ajoute n jours à une date ISO (yyyy-mm-dd), en UTC pour éviter les surprises d'heure d'été */
export const addDaysIso = (iso: string, days: number) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
};

export const fmtSigned = (v: number) => (v > 0 ? `+${fmtInt(v)}` : v < 0 ? `−${fmtInt(-v)}` : "0");

export interface StockInsight {
  highlight: string;
  text: string;
}

export function buildStockInsights(data: StockAnalysisDto): StockInsight[] {
  if (data.totalStock === 0) return [];
  const out: StockInsight[] = [];

  out.push({
    highlight: `${fmtInt(data.premieresTranches)} dossiers`,
    text: `dans les deux premières tranches (≤ 15 j), soit ${fmtPct(data.partPremieresTranches)} du stock.`,
  });

  if (data.ancienneteSup15 > 0) {
    out.push({
      highlight: `${fmtInt(data.ancienneteSup15)} dossiers > 15 j`,
      text:
        data.ancienneteSup30 > 0
          ? `dont ${fmtInt(data.ancienneteSup30)} de plus de 30 j (${fmtPct(data.partSup30)} du stock).`
          : "mais aucun au-delà de 30 j.",
    });
  } else {
    out.push({ highlight: "Aucun dossier", text: "n'a plus de 15 jours d'ancienneté." });
  }

  const oldest = data.dossiers[0];
  if (oldest && oldest.anciennete !== null) {
    const note = oldest.situation ?? (oldest.statut ? oldest.statut.toLowerCase() : null);
    out.push({
      highlight: `Dossier ${oldest.numInter ?? "?"}`,
      text: `le plus ancien : ${fmtInt(oldest.anciennete)} j${note ? ` — ${note}` : ""}.`,
    });
  }

  const sansSituation = data.dossiers.filter(
    (d) => (d.tranche === "GT30" || d.tranche === "GT60") && !d.situation
  ).length;
  if (sansSituation > 0) {
    out.push({
      highlight: `${fmtInt(sansSituation)} dossier${sansSituation > 1 ? "s" : ""} > 30 j`,
      text: "sans situation renseignée : à compléter avant l'envoi du rapport.",
    });
  }

  if (data.deltaPrecedent !== null) {
    const prev = data.historique.length >= 2 ? data.historique[data.historique.length - 2] : null;
    const current = data.historique.find((h) => h.courant);
    const prevLabel = prev && current && prev.batchId !== current.batchId ? prev.label : "l'injection précédente";
    out.push({
      highlight: `${fmtSigned(data.deltaPrecedent)} dossier${Math.abs(data.deltaPrecedent) > 1 ? "s" : ""}`,
      text: `par rapport à ${prevLabel}.`,
    });
  }

  return out;
}

/** Méta-ligne d'un dossier : « RACC · RDV 16/07 · A CLOTURER » */
export const dossierMeta = (d: StockDossierDto) =>
  [d.type, d.dateRdv ? `RDV ${fmtDayMonth(d.dateRdv)}` : null, d.statut]
    .filter(Boolean)
    .join(" · ");
