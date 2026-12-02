import { FailureAnalysisDto, TypeFilter } from "@/types/coprod";

/** Couleur signature par porteur (alignée sur le reporting ATS / SFR). */
export const PORTEUR_COLORS: Record<string, string> = {
  ANC: "#e11d48",
  ATS: "#65a30d",
  SOL_TECH: "#ea580c",
  CDD: "#b07b4f",
  ANC_RESEAUX: "#9f1239",
  GUF: "#7c3aed",
  NON_CLASSE: "#94a3b8",
};

export const porteurColor = (key: string | null | undefined) =>
  (key && PORTEUR_COLORS[key]) || PORTEUR_COLORS.NON_CLASSE;

export const PORTEUR_KEY_BY_LABEL: Record<string, string> = {
  ANC: "ANC",
  ATS: "ATS",
  "SOL TECH": "SOL_TECH",
  CDD: "CDD",
  "ANC – Réseaux": "ANC_RESEAUX",
  GUF: "GUF",
  "Non classé": "NON_CLASSE",
};

export type HeatLevel = "low" | "mid" | "high" | "max";

export const HEAT_LEGEND: { level: HeatLevel; label: string }[] = [
  { level: "low", label: "Faible" },
  { level: "mid", label: "Moyen" },
  { level: "high", label: "Élevé" },
  { level: "max", label: "Très élevé" },
];

/** Intensité relative au pic de la matrice (code × semaine). */
export function heatLevel(value: number, max: number): HeatLevel {
  if (max <= 0) return "low";
  const ratio = value / max;
  if (ratio >= 0.75) return "max";
  if (ratio >= 0.5) return "high";
  if (ratio >= 0.28) return "mid";
  return "low";
}

export const fmtPct = (value: number) =>
  `${value.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

export const fmtInt = (value: number) => value.toLocaleString("fr-FR");

export const activityLabel = (type: TypeFilter) =>
  type === "RACC" ? "Raccordement" : type === "SAV" ? "SAV" : "Toutes activités";

export const weekRange = (semaines: number[]) =>
  semaines.length === 0
    ? "—"
    : semaines.length === 1
    ? `S${semaines[0]}`
    : `S${semaines[0]} à S${semaines[semaines.length - 1]}`;

export interface Insight {
  highlight: string;
  text: string;
}

/** Messages « À retenir » générés à partir des données. */
export function buildInsights(data: FailureAnalysisDto): Insight[] {
  const insights: Insight[] = [];
  if (data.totalEchecs === 0) return insights;

  const topPorteur = data.porteurs[0];
  if (topPorteur && topPorteur.total > 0) {
    insights.push({
      highlight: `${topPorteur.label}`,
      text: `concentre ${fmtInt(topPorteur.total)} échecs (${fmtPct(topPorteur.part)}) du volume total.`,
    });
  }

  const codes = data.topCodes.filter((c) => !c.autres);
  const top3 = codes.slice(0, 3);
  if (top3.length > 0) {
    const sum = top3.reduce((acc, c) => acc + c.total, 0);
    const share = (sum * 100) / data.totalEchecs;
    const ties = codes.slice(3).filter((c) => c.total === top3[top3.length - 1].total);
    insights.push({
      highlight: top3.map((c) => c.label).join(", "),
      text: `cumulent ${fmtInt(sum)} échecs (${fmtPct(Math.round(share * 10) / 10)})${
        ties.length > 0 ? `. ${ties.map((c) => c.label).join(", ")} ex æquo avec ${top3[top3.length - 1].label}` : ""
      }.`,
    });
  }

  if (data.weekly.length >= 2 && data.deltaPoints !== null) {
    const first = data.weekly[0];
    const last = data.weekly[data.weekly.length - 1];
    const sign = data.deltaPoints > 0 ? "+" : "";
    insights.push({
      highlight: `${first.label} → ${last.label}`,
      text: `taux d'échec ${fmtPct(first.tauxEchec)} → ${fmtPct(last.tauxEchec)} (${sign}${data.deltaPoints.toLocaleString(
        "fr-FR",
        { minimumFractionDigits: 1, maximumFractionDigits: 1 }
      )} pt).`,
    });
  }

  return insights;
}

/* ===== Période analysée ===== */

export type FailurePeriod =
  | { mode: "last"; n: number }
  | { mode: "all" }
  | { mode: "custom"; semaines: number[] };

export const DEFAULT_PERIOD: FailurePeriod = { mode: "last", n: 2 };

export const PERIOD_PRESETS: { key: string; label: string; period: FailurePeriod }[] = [
  { key: "last-2", label: "2 sem.", period: { mode: "last", n: 2 } },
  { key: "last-4", label: "4 sem.", period: { mode: "last", n: 4 } },
  { key: "last-8", label: "8 sem.", period: { mode: "last", n: 8 } },
  { key: "all", label: "Tout", period: { mode: "all" } },
];

export const periodKey = (p: FailurePeriod) =>
  p.mode === "last" ? `last-${p.n}` : p.mode === "all" ? "all" : "custom";

/** Semaines sélectionnées (vue optimiste, avant la réponse du backend). */
export function selectedWeeksFor(period: FailurePeriod, available: number[]): number[] {
  if (period.mode === "all") return available;
  if (period.mode === "last") return available.slice(Math.max(0, available.length - period.n));
  const set = new Set(period.semaines);
  return available.filter((w) => set.has(w));
}

/** Paramètres d'API correspondant à une période. */
export function periodToQuery(period: FailurePeriod): { weeks?: number; semaines?: number[] } {
  if (period.mode === "all") return { weeks: 53 };
  if (period.mode === "last") return { weeks: period.n };
  return { semaines: [...period.semaines].sort((a, b) => a - b) };
}

export function periodShortLabel(period: FailurePeriod, semaines: number[]): string {
  if (period.mode === "custom") {
    return semaines.length <= 3 ? semaines.map((s) => `S${s}`).join(" · ") : `${semaines.length} sem. perso`;
  }
  return weekRange(semaines);
}
