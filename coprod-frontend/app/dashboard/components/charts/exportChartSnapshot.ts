import {
  KpiSummaryDto,
  RegionFilter,
  TypeFilter,
  WeeklyStatDto,
} from "@/types/coprod";

export interface ExportChartOptions {
  data: WeeklyStatDto[];
  kpis: KpiSummaryDto;
  region: RegionFilter;
  type: TypeFilter;
  fileName: string | null;
}

export type ExportResultStatus = "saved" | "downloaded" | "cancelled";

interface SaveFilePickerHandle {
  createWritable: () => Promise<{
    write: (data: Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

interface WindowWithSavePicker {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{
      description: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<SaveFilePickerHandle>;
}

/**
 * Calcule un plafond propre divisible par 4 pour l'axe Y gauche.
 * headroomFactor = 1.15 par défaut (scène 3D), 1.55+ pour la capture HD
 * afin que la courbe % flotte au-dessus des barres sans chevauchement.
 */
export function computeNiceVolumeMax(
  rawMax: number,
  headroomFactor = 1.15
): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 100;
  const padded = rawMax * headroomFactor;
  const rawStep = padded / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;

  const candidates = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10];
  const niceMultiplier =
    candidates.find((c) => c >= normalized) ?? Math.ceil(normalized);

  const niceStep = Math.max(1, Math.ceil(niceMultiplier * magnitude));
  return niceStep * 4;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawTopRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

type KpiIconType = "sigma" | "check" | "percent" | "trend" | "star";

function drawKpiVectorIcon(
  ctx: CanvasRenderingContext2D,
  type: KpiIconType,
  cx: number,
  cy: number
) {
  ctx.save();
  ctx.strokeStyle = "#ffffff";
  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (type === "sigma") {
    ctx.beginPath();
    ctx.moveTo(cx + 9, cy - 10);
    ctx.lineTo(cx - 9, cy - 10);
    ctx.lineTo(cx + 2, cy);
    ctx.lineTo(cx - 9, cy + 10);
    ctx.lineTo(cx + 9, cy + 10);
    ctx.stroke();
  } else if (type === "check") {
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 1);
    ctx.lineTo(cx - 3, cy + 8);
    ctx.lineTo(cx + 11, cy - 8);
    ctx.stroke();
  } else if (type === "percent") {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 9);
    ctx.lineTo(cx + 8, cy - 9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 6, 3.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 6, cy + 6, 3.2, 0, Math.PI * 2);
    ctx.stroke();
  } else if (type === "trend") {
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy + 7);
    ctx.lineTo(cx - 3, cy - 1);
    ctx.lineTo(cx + 2, cy + 3);
    ctx.lineTo(cx + 11, cy - 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy - 7);
    ctx.lineTo(cx + 11, cy - 7);
    ctx.lineTo(cx + 11, cy);
    ctx.stroke();
  } else if (type === "star") {
    ctx.beginPath();
    const spikes = 5;
    const outerR = 11;
    const innerR = 4.8;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

function formatNum(n: number): string {
  return Math.round(n).toLocaleString("fr-FR");
}

function formatPct(n: number): string {
  return `${n.toFixed(1).replace(".", ",")} %`;
}

/**
 * Trace une courbe Catmull-Rom -> Bézier cubique qui passe EXACTEMENT
 * par le centre de chaque point (zéro décalage sur les sommets).
 */
function traceExactSpline(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  minY: number,
  maxY: number
) {
  if (pts.length === 0) return;
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 1) return;

  const tension = 0.18;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = Math.min(
      maxY,
      Math.max(minY, p1.y + (p2.y - p0.y) * tension)
    );
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = Math.min(
      maxY,
      Math.max(minY, p2.y - (p3.y - p1.y) * tension)
    );

    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
  }
}

export async function exportDetailedChartImage(
  options: ExportChartOptions
): Promise<ExportResultStatus> {
  const { data, kpis, region, type, fileName } = options;

  const W = 2400;
  const H = 1720;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Impossible d'initialiser le moteur graphique Canvas 2D.");
  }

  const regionLabel =
    region === "REUNION" ? "LA RÉUNION · 974" : "MAYOTTE · 976";
  const activityLabel =
    type === "SAV" ? "SAV" : type === "RACC" ? "RACC" : "RACC & SAV";
  const periodLabel =
    data.length > 0
      ? `${data[0].label} → ${data[data.length - 1].label}`
      : "N/A";
  const nowStr = new Date().toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // ========================================================
  // 1. FOND CÉRAMIQUE PREMIUM & GRILLE ARCHITECTURALE
  // ========================================================
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#ffffff");
  bgGrad.addColorStop(0.5, "#f7f8fc");
  bgGrad.addColorStop(1, "#fff1f3");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Halo crimson doux en haut à droite
  const haloTop = ctx.createRadialGradient(W - 220, 120, 20, W - 220, 120, 620);
  haloTop.addColorStop(0, "rgba(225, 29, 72, 0.08)");
  haloTop.addColorStop(1, "rgba(225, 29, 72, 0)");
  ctx.fillStyle = haloTop;
  ctx.fillRect(0, 0, W, H);

  // Micro-grille architecturale
  ctx.strokeStyle = "rgba(15, 23, 42, 0.028)";
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 60) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 60) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Barre laser supérieure Crimson
  const topBarGrad = ctx.createLinearGradient(0, 0, W, 0);
  topBarGrad.addColorStop(0, "#881337");
  topBarGrad.addColorStop(0.45, "#e11d48");
  topBarGrad.addColorStop(1, "#fb7185");
  ctx.fillStyle = topBarGrad;
  ctx.fillRect(0, 0, W, 10);

  // ========================================================
  // 2. HEADER EXÉCUTIF FLOTTANT COPROD ATS
  // ========================================================
  const padX = 68;
  const headerY = 34;
  const headerH = 112;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.06)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, padX, headerY, W - padX * 2, headerH, 24);
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, padX, headerY, W - padX * 2, headerH, 24);
  ctx.strokeStyle = "rgba(225, 29, 72, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Emblem ATS sculpté
  const embX = padX + 24;
  const embY = headerY + 18;
  drawRoundedRect(ctx, embX, embY, 76, 76, 20);
  const emblemGrad = ctx.createLinearGradient(embX, embY, embX + 76, embY + 76);
  emblemGrad.addColorStop(0, "#e11d48");
  emblemGrad.addColorStop(1, "#9f1239");
  ctx.fillStyle = emblemGrad;
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = '800 28px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ATS", embX + 38, embY + 39);

  // Titre & Sous-titre
  ctx.textAlign = "left";
  ctx.fillStyle = "#e11d48";
  ctx.font = '800 16px "JetBrains Mono", monospace';
  ctx.fillText(
    `KYNTUS GROUP  ·  COPROD TELEMETRY  ·  PÉRIODE ${periodLabel}`,
    embX + 98,
    headerY + 37
  );

  ctx.fillStyle = "#090d16";
  ctx.font = '800 36px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText(
    `ÉVOLUTION HEBDOMADAIRE — ACTIVITÉ ${activityLabel}`,
    embX + 98,
    headerY + 77
  );

  // Badge Territoire & Métadonnées droite
  const pillW = 284;
  const pillX = W - padX - 24 - pillW;
  drawRoundedRect(ctx, pillX, headerY + 18, pillW, 40, 20);
  const pillGrad = ctx.createLinearGradient(pillX, headerY + 18, pillX + pillW, headerY + 58);
  pillGrad.addColorStop(0, "#e11d48");
  pillGrad.addColorStop(1, "#be123c");
  ctx.fillStyle = pillGrad;
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = '800 18px "JetBrains Mono", monospace';
  ctx.textAlign = "center";
  ctx.fillText(regionLabel, pillX + pillW / 2, headerY + 39);

  ctx.textAlign = "right";
  ctx.fillStyle = "#64748b";
  ctx.font = '700 15px "JetBrains Mono", monospace';
  const sourceInfo = fileName
    ? `${fileName}  ·  ${nowStr}`
    : `Exporté le ${nowStr}`;
  ctx.fillText(sourceInfo, W - padX - 24, headerY + 82);

  // ========================================================
  // 3. STRIP DES 5 CARTES KPI (SANS "KPI-01", ICÔNES VECTORIELLES)
  // ========================================================
  const kpiY = 172;
  const kpiH = 160;
  const kpiGap = 22;
  const kpiW = (W - padX * 2 - kpiGap * 4) / 5;

  const tauxTitle =
    type === "SAV"
      ? "TAUX SAV MOYEN"
      : type === "RACC"
      ? "TAUX RACC MOYEN"
      : "TAUX GLOBAL MOYEN";

  const kpiItems: Array<{
    title: string;
    value: string;
    sub: string;
    color: string;
    deep: string;
    icon: KpiIconType;
  }> = [
    {
      title: "VOLUME TOTAL",
      value: formatNum(kpis.volumeTotal),
      sub: "Interventions totales",
      color: "#e11d48",
      deep: "#9f1239",
      icon: "sigma",
    },
    {
      title: "VOLUME OK",
      value: formatNum(kpis.volumeOk),
      sub: "Clôture terminée",
      color: "#059669",
      deep: "#065f46",
      icon: "check",
    },
    {
      title: tauxTitle,
      value: formatPct(kpis.tauxMoyen),
      sub: "Taux global pondéré",
      color: "#ea580c",
      deep: "#9a3412",
      icon: "percent",
    },
    {
      title: "VOLUME MOYEN / SEM.",
      value: kpis.volumeMoyenSemaine.toLocaleString("fr-FR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
      sub: kpis.maxSemaine
        ? `Moyenne S1 → S${kpis.maxSemaine}`
        : "Interventions / sem.",
      color: "#2563eb",
      deep: "#1e40af",
      icon: "trend",
    },
    {
      title: "VOLUME MAX",
      value: formatNum(kpis.volumeMax),
      sub: kpis.semaineMax
        ? `Pic d'activité · S${kpis.semaineMax}`
        : "Pic hebdomadaire",
      color: "#7c3aed",
      deep: "#5b21b6",
      icon: "star",
    },
  ];

  kpiItems.forEach((item, idx) => {
    const x = padX + idx * (kpiW + kpiGap);

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.065)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    drawRoundedRect(ctx, x, kpiY, kpiW, kpiH, 22);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, x, kpiY, kpiW, kpiH, 22);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Accent top bar fin
    drawTopRoundedRect(ctx, x + 22, kpiY, kpiW - 44, 5, 4);
    ctx.fillStyle = item.color;
    ctx.fill();

    // Titre principal de l'indicateur en haut à gauche
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#475569";
    ctx.font = '800 17px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(item.title, x + 24, kpiY + 38);

    // Pod icône vectorielle en haut à droite
    const podSize = 46;
    const podX = x + kpiW - podSize - 20;
    const podY = kpiY + 18;
    drawRoundedRect(ctx, podX, podY, podSize, podSize, 14);
    const podGrad = ctx.createLinearGradient(
      podX,
      podY,
      podX + podSize,
      podY + podSize
    );
    podGrad.addColorStop(0, item.color);
    podGrad.addColorStop(1, item.deep);
    ctx.fillStyle = podGrad;
    ctx.fill();
    drawKpiVectorIcon(ctx, item.icon, podX + podSize / 2, podY + podSize / 2);

    // Valeur géante au centre
    ctx.fillStyle = "#090d16";
    ctx.font = '800 48px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(item.value, x + 24, kpiY + 92);

    // Ligne séparatrice + footer avec pastille colorée
    ctx.strokeStyle = "rgba(15, 23, 42, 0.065)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 24, kpiY + 124);
    ctx.lineTo(x + kpiW - 24, kpiY + 124);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + 30, kpiY + 141, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();

    ctx.fillStyle = "#64748b";
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText(item.sub, x + 44, kpiY + 142);
  });

  // ========================================================
  // 4. CARTE GRAPHIQUE HD (ZÉRO CHEVAUCHEMENT + SPLINE EXACTE)
  // ========================================================
  const chartCardX = padX;
  const chartCardY = 358;
  const chartCardW = W - padX * 2;
  const chartCardH = 876;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.07)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, chartCardX, chartCardY, chartCardW, chartCardH, 26);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, chartCardX, chartCardY, chartCardW, chartCardH, 26);
  ctx.strokeStyle = "rgba(225, 29, 72, 0.16)";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Bandeau haut interne du graphique
  const topStripY = chartCardY + 44;
  let legendX = chartCardX + 42;
  const legendItems = [
    { label: "VOLUME TOTAL", color: "#e11d48", kind: "box" as const },
    { label: "VOLUME OK", color: "#059669", kind: "box" as const },
    ...(kpis.semaineMax
      ? [
          {
            label: `PIC MAX (S${kpis.semaineMax})`,
            color: "#7c3aed",
            kind: "box" as const,
          },
        ]
      : []),
    {
      label: `COURBE % ${activityLabel}`,
      color: "#059669",
      kind: "line" as const,
    },
  ];

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  legendItems.forEach((leg) => {
    if (leg.kind === "box") {
      drawRoundedRect(ctx, legendX, topStripY - 9, 18, 18, 5);
      ctx.fillStyle = leg.color;
      ctx.fill();
      legendX += 28;
    } else {
      ctx.fillStyle = leg.color;
      ctx.fillRect(legendX, topStripY - 2.5, 28, 5);
      ctx.beginPath();
      ctx.arc(legendX + 14, topStripY, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = leg.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      legendX += 38;
    }
    ctx.fillStyle = "#1e293b";
    ctx.font = '800 17px "JetBrains Mono", monospace';
    ctx.fillText(leg.label, legendX, topStripY);
    legendX += ctx.measureText(leg.label).width + 38;
  });

  ctx.textAlign = "right";
  ctx.fillStyle = "#64748b";
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText(
    "BARRES = VOLUMES (AXE GAUCHE)   |   COURBE = TAUX % (AXE DROIT)",
    chartCardX + chartCardW - 42,
    topStripY
  );

  // Dimensions zone de tracé
  const plotLeft = chartCardX + 122;
  const plotRight = chartCardX + chartCardW - 122;
  const plotTop = chartCardY + 116;
  const plotBottom = chartCardY + chartCardH - 114;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  // Headroom 1.62x sur l'axe gauche -> les barres max montent à ~60%,
  // laissant la courbe % (65%-90%) flotter proprement AU-DESSUS sans collision !
  const rawMaxVol = Math.max(
    ...data.map((d) => Math.max(d.volumeTotal, d.volumeOk)),
    1
  );
  const niceYMax = computeNiceVolumeMax(rawMaxVol, 1.62);

  // Grilles horizontales + Axe Y Gauche + Axe Y Droite
  for (let s = 0; s <= 4; s++) {
    const ratio = s / 4;
    const y = plotBottom - ratio * plotH;

    ctx.beginPath();
    ctx.setLineDash(s === 0 ? [] : [8, 8]);
    ctx.strokeStyle =
      s === 0 ? "rgba(225, 29, 72, 0.35)" : "rgba(15, 23, 42, 0.085)";
    ctx.lineWidth = s === 0 ? 2.5 : 1.5;
    ctx.moveTo(plotLeft, y);
    ctx.lineTo(plotRight, y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Axe Y Gauche (Volumes)
    const volTick = Math.round(niceYMax * ratio);
    ctx.textAlign = "right";
    ctx.fillStyle = "#334155";
    ctx.font = '800 19px "JetBrains Mono", monospace';
    ctx.fillText(formatNum(volTick), plotLeft - 22, y);

    // Axe Y Droite (%)
    const pctTick = Math.round(ratio * 100);
    ctx.textAlign = "left";
    ctx.fillStyle = "#059669";
    ctx.font = '800 19px "JetBrains Mono", monospace';
    ctx.fillText(`${pctTick}%`, plotRight + 22, y);
  }

  // Titres verticaux des deux axes Y
  ctx.save();
  ctx.translate(chartCardX + 34, plotTop + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e11d48";
  ctx.font = '800 16px "JetBrains Mono", monospace';
  ctx.fillText("VOLUMES (INTERVENTIONS)", 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(chartCardX + chartCardW - 34, plotTop + plotH / 2);
  ctx.rotate(Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillStyle = "#059669";
  ctx.font = '800 16px "JetBrains Mono", monospace';
  ctx.fillText(`TAUX % ${activityLabel}`, 0, 0);
  ctx.restore();

  // Paramètres des colonnes
  const count = Math.max(data.length, 1);
  const slotW = plotW / count;
  const isDense = count > 26;
  const barGap = Math.max(4, Math.min(9, slotW * 0.08));
  const barW = Math.max(9, Math.min(38, (slotW * 0.72 - barGap) / 2));

  const curvePts: Array<{
    x: number;
    y: number;
    taux: number;
    isPeak: boolean;
  }> = [];

  // 4A. Bandes alternées + Barres + Valeurs
  data.forEach((row, idx) => {
    const centerX = plotLeft + (idx + 0.5) * slotW;
    const isPeak = kpis.semaineMax !== null && row.semaine === kpis.semaineMax;

    // Mise en valeur verticale subtile pour chaque colonne impaire ou Pic Max
    if (isPeak) {
      drawRoundedRect(
        ctx,
        centerX - slotW * 0.46,
        plotTop - 12,
        slotW * 0.92,
        plotH + 12,
        14
      );
      ctx.fillStyle = "rgba(124, 58, 237, 0.075)";
      ctx.fill();
    } else if (idx % 2 === 1) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.014)";
      ctx.fillRect(centerX - slotW / 2, plotTop, slotW, plotH);
    }

    const totalH = Math.max(4, (row.volumeTotal / niceYMax) * plotH);
    const okH = Math.max(4, (row.volumeOk / niceYMax) * plotH);

    const totalX = centerX - barW - barGap / 2;
    const okX = centerX + barGap / 2;
    const totalY = plotBottom - totalH;
    const okY = plotBottom - okH;

    // Barre Volume Total
    const totalGrad = ctx.createLinearGradient(0, totalY, 0, plotBottom);
    if (isPeak) {
      totalGrad.addColorStop(0, "#7c3aed");
      totalGrad.addColorStop(1, "#a78bfa");
    } else {
      totalGrad.addColorStop(0, "#e11d48");
      totalGrad.addColorStop(1, "#fb7185");
    }
    drawTopRoundedRect(
      ctx,
      totalX,
      totalY,
      barW,
      totalH,
      Math.min(8, barW / 2)
    );
    ctx.fillStyle = totalGrad;
    ctx.fill();

    // Barre Volume OK
    const okGrad = ctx.createLinearGradient(0, okY, 0, plotBottom);
    okGrad.addColorStop(0, "#059669");
    okGrad.addColorStop(1, "#34d399");
    drawTopRoundedRect(ctx, okX, okY, barW, okH, Math.min(8, barW / 2));
    ctx.fillStyle = okGrad;
    ctx.fill();

    // Coordonnée exacte de la courbe % (alignée sur l'axe droit 0..100%)
    const rateRatio = Math.min(100, Math.max(0, row.taux)) / 100;
    const rateY = plotBottom - rateRatio * plotH;
    curvePts.push({ x: centerX, y: rateY, taux: row.taux, isPeak });

    // Chiffres exacts des barres (Total & OK) avec anti-collision courbe
    const valFontSize = isDense ? 13 : count > 18 ? 15 : 17;
    ctx.font = `800 ${valFontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = "center";

    // Si la courbe passe très proche du haut de la barre, placer le chiffre proprement à l'intérieur
    const totalNearCurve = Math.abs(totalY - rateY) < 38 && totalH > 34;
    if (totalNearCurve) {
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(row.volumeTotal), totalX + barW / 2, totalY + 18);
    } else if (isDense) {
      ctx.save();
      ctx.translate(totalX + barW / 2, totalY - 8);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "left";
      ctx.fillStyle = isPeak ? "#6d28d9" : "#be123c";
      ctx.fillText(String(row.volumeTotal), 0, 0);
      ctx.restore();
    } else {
      ctx.fillStyle = isPeak ? "#6d28d9" : "#be123c";
      ctx.fillText(String(row.volumeTotal), totalX + barW / 2, totalY - 14);
    }

    const okNearCurve = Math.abs(okY - rateY) < 38 && okH > 34;
    if (okNearCurve) {
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(row.volumeOk), okX + barW / 2, okY + 18);
    } else if (isDense) {
      ctx.save();
      ctx.translate(okX + barW / 2, okY - 8);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "left";
      ctx.fillStyle = "#047857";
      ctx.fillText(String(row.volumeOk), 0, 0);
      ctx.restore();
    } else {
      ctx.fillStyle = "#047857";
      ctx.fillText(String(row.volumeOk), okX + barW / 2, okY - 14);
    }

    // Label Axe X (Semaine)
    const xFontSize = count > 34 ? 15 : count > 22 ? 17 : 19;
    ctx.textAlign = "center";
    ctx.fillStyle = isPeak ? "#7c3aed" : "#334155";
    ctx.font = `800 ${xFontSize}px "JetBrains Mono", monospace`;
    ctx.fillText(row.label, centerX, plotBottom + 30);

    if (isPeak) {
      drawRoundedRect(ctx, centerX - 40, plotBottom + 48, 80, 24, 12);
      ctx.fillStyle = "#7c3aed";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.fillText("PIC MAX", centerX, plotBottom + 61);
    }
  });

  // 4B. Voile dégradé ultra-léger sous la courbe % + Courbe Spline EXACTE
  if (curvePts.length >= 2) {
    // Remplissage subtil sous la courbe
    ctx.save();
    ctx.beginPath();
    traceExactSpline(ctx, curvePts, plotTop, plotBottom);
    const lastPt = curvePts[curvePts.length - 1];
    ctx.lineTo(lastPt.x, plotBottom);
    ctx.lineTo(curvePts[0].x, plotBottom);
    ctx.closePath();
    const areaGrad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
    areaGrad.addColorStop(0, "rgba(5, 150, 105, 0.11)");
    areaGrad.addColorStop(0.55, "rgba(5, 150, 105, 0.025)");
    areaGrad.addColorStop(1, "rgba(5, 150, 105, 0)");
    ctx.fillStyle = areaGrad;
    ctx.fill();
    ctx.restore();

    // Tracé de la courbe qui traverse EXACTEMENT chaque point
    ctx.save();
    ctx.shadowColor = "rgba(5, 150, 105, 0.32)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.strokeStyle = "#059669";
    ctx.lineWidth = 4.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    ctx.beginPath();
    traceExactSpline(ctx, curvePts, plotTop, plotBottom);
    ctx.stroke();
    ctx.restore();
  }

  // 4C. Points sur la courbe + Badges % (centrés exactement au-dessus de chaque point)
  curvePts.forEach((pt, idx) => {
    // Cercle blanc centré sur la spline
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.isPeak ? 8.5 : 7, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = pt.isPeak ? "#7c3aed" : "#059669";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Badge % au-dessus du point
    const staggerY = isDense && idx % 2 === 1 ? -46 : -26;
    const badgeY = Math.max(plotTop - 22, pt.y + staggerY);
    const pctText = `${Math.round(pt.taux)}%`;
    const pillWidth = isDense ? 48 : 58;
    const pillHeight = 26;

    drawRoundedRect(
      ctx,
      pt.x - pillWidth / 2,
      badgeY - pillHeight / 2,
      pillWidth,
      pillHeight,
      11
    );

    const isHigh = pt.taux >= 75;
    const isMed = pt.taux >= 65 && pt.taux < 75;

    ctx.fillStyle = isHigh ? "#ecfdf5" : isMed ? "#fff7ed" : "#fff1f2";
    ctx.fill();
    ctx.strokeStyle = isHigh
      ? "rgba(5, 150, 105, 0.45)"
      : isMed
      ? "rgba(234, 88, 12, 0.45)"
      : "rgba(225, 29, 72, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = isHigh ? "#047857" : isMed ? "#c2410c" : "#be123c";
    ctx.font = `800 ${isDense ? 13 : 14}px "JetBrains Mono", monospace`;
    ctx.fillText(pctText, pt.x, badgeY + 0.5);
  });

  // ========================================================
  // 5. SYNTHÈSE EXÉCUTIVE (4 BLOCS CHIFFRÉS)
  // ========================================================
  const bestWeek = data.reduce<WeeklyStatDto | null>(
    (best, cur) => (!best || cur.taux > best.taux ? cur : best),
    null
  );
  const worstWeek = data.reduce<WeeklyStatDto | null>(
    (worst, cur) => (!worst || cur.taux < worst.taux ? cur : worst),
    null
  );
  const minVolWeek = data.reduce<WeeklyStatDto | null>(
    (minW, cur) => (!minW || cur.volumeTotal < minW.volumeTotal ? cur : minW),
    null
  );

  const totalEchecs = Math.max(0, kpis.volumeTotal - kpis.volumeOk);
  const tauxEchec =
    kpis.volumeTotal > 0 ? (totalEchecs / kpis.volumeTotal) * 100 : 0;

  const stripY = 1260;
  const stripH = 128;
  const stripGap = 22;
  const stripW = (W - padX * 2 - stripGap * 3) / 4;

  const insights = [
    {
      label: "MEILLEURE PERFORMANCE",
      value: bestWeek
        ? `${bestWeek.label}  ·  ${formatPct(bestWeek.taux)}`
        : "N/A",
      detail: bestWeek
        ? `${formatNum(bestWeek.volumeOk)} OK sur ${formatNum(bestWeek.volumeTotal)} interventions`
        : "",
      color: "#059669",
    },
    {
      label: "POINT D'ATTENTION (MIN)",
      value: worstWeek
        ? `${worstWeek.label}  ·  ${formatPct(worstWeek.taux)}`
        : "N/A",
      detail: worstWeek
        ? `${formatNum(worstWeek.volumeOk)} OK sur ${formatNum(worstWeek.volumeTotal)} interventions`
        : "",
      color: "#ea580c",
    },
    {
      label: "TOTAL ÉCHECS / NON-CLOS",
      value: `${formatNum(totalEchecs)}  (${formatPct(tauxEchec)})`,
      detail: `Écart sur ${formatNum(kpis.volumeTotal)} interventions analysées`,
      color: "#e11d48",
    },
    {
      label: "AMPLITUDE HEBDOMADAIRE",
      value:
        minVolWeek && kpis.semaineMax
          ? `${formatNum(minVolWeek.volumeTotal)} → ${formatNum(kpis.volumeMax)}`
          : "N/A",
      detail: `${data.length} semaines actives (${periodLabel})`,
      color: "#7c3aed",
    },
  ];

  insights.forEach((ins, idx) => {
    const x = padX + idx * (stripW + stripGap);
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.05)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    drawRoundedRect(ctx, x, stripY, stripW, stripH, 20);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, x, stripY, stripW, stripH, 20);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawRoundedRect(ctx, x + 22, stripY + 18, 42, 5, 3);
    ctx.fillStyle = ins.color;
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.fillText(ins.label, x + 22, stripY + 42);

    ctx.fillStyle = "#090d16";
    ctx.font = '800 28px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(ins.value, x + 22, stripY + 78);

    ctx.fillStyle = "#475569";
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(ins.detail, x + 22, stripY + 108);
  });

  // ========================================================
  // 6. LÉGENDE EXPLICATIVE & GUIDE DE LECTURE COMPLET
  // ========================================================
  const guideY = 1414;
  const guideH = 236;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.05)";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, padX, guideY, W - padX * 2, guideH, 22);
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, padX, guideY, W - padX * 2, guideH, 22);
  ctx.strokeStyle = "rgba(225, 29, 72, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // En-tête du guide de lecture
  drawRoundedRect(ctx, padX + 24, guideY + 20, 260, 28, 10);
  ctx.fillStyle = "#fff1f2";
  ctx.fill();
  ctx.fillStyle = "#be123c";
  ctx.font = '800 14px "JetBrains Mono", monospace';
  ctx.textAlign = "center";
  ctx.fillText("LÉGENDE & GUIDE DE LECTURE", padX + 154, guideY + 35);

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = '600 15px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText(
    "Signification de chaque indicateur, couleur et méthode de calcul affichés sur ce rapport :",
    padX + 304,
    guideY + 35
  );

  // Grille 2 lignes × 3 colonnes
  const guideCols = 3;
  const guidePadInner = 28;
  const guideColGap = 28;
  const guideCellW =
    (W - padX * 2 - guidePadInner * 2 - guideColGap * (guideCols - 1)) /
    guideCols;

  const guideEntries: Array<{
    swatch: "crimson" | "emerald" | "violet" | "curve" | "thresholds" | "formula";
    title: string;
    desc: string;
  }> = [
    {
      swatch: "crimson",
      title: "Barre Rouge — Volume Total (Axe gauche)",
      desc: "Nombre total d'interventions enregistrées sur la semaine.",
    },
    {
      swatch: "emerald",
      title: "Barre Verte — Volume OK (Axe gauche)",
      desc: "Interventions validées avec statut « Clôture Terminée ».",
    },
    {
      swatch: "violet",
      title: "Barre Violette — Pic Max Hebdomadaire",
      desc: "Semaine ayant atteint le volume total record de la période.",
    },
    {
      swatch: "curve",
      title: `Courbe Verte — Taux % ${activityLabel} (Axe droit 0–100 %)`,
      desc: "Taux de réussite hebdomadaire = (Volume OK ÷ Volume Total) × 100.",
    },
    {
      swatch: "thresholds",
      title: "Couleur des Badges % (Seuils de performance)",
      desc: "Vert ≥ 75 % (Optimal) · Orange 65–74 % (Vigilance) · Rouge < 65 % (Alerte).",
    },
    {
      swatch: "formula",
      title: "Formules Clés (Moyenne & Échecs)",
      desc: "Moy./Sem. = Total ÷ Semaine Max · Échecs = Volume Total − Volume OK.",
    },
  ];

  guideEntries.forEach((entry, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const gx = padX + guidePadInner + col * (guideCellW + guideColGap);
    const gy = guideY + 72 + row * 74;

    // Micro-carte interne douce
    drawRoundedRect(ctx, gx, gy, guideCellW, 60, 14);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.06)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Swatch visuel à gauche
    const sx = gx + 16;
    const sy = gy + 30;
    if (entry.swatch === "crimson") {
      drawRoundedRect(ctx, sx, sy - 11, 22, 22, 6);
      ctx.fillStyle = "#e11d48";
      ctx.fill();
    } else if (entry.swatch === "emerald") {
      drawRoundedRect(ctx, sx, sy - 11, 22, 22, 6);
      ctx.fillStyle = "#059669";
      ctx.fill();
    } else if (entry.swatch === "violet") {
      drawRoundedRect(ctx, sx, sy - 11, 22, 22, 6);
      ctx.fillStyle = "#7c3aed";
      ctx.fill();
    } else if (entry.swatch === "curve") {
      ctx.fillStyle = "#059669";
      ctx.fillRect(sx - 2, sy - 2, 26, 4);
      ctx.beginPath();
      ctx.arc(sx + 11, sy, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#059669";
      ctx.lineWidth = 2.8;
      ctx.stroke();
    } else if (entry.swatch === "thresholds") {
      [
        { c: "#059669", dx: 0 },
        { c: "#ea580c", dx: 9 },
        { c: "#e11d48", dx: 18 },
      ].forEach((dot) => {
        ctx.beginPath();
        ctx.arc(sx + dot.dx + 2, sy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = dot.c;
        ctx.fill();
      });
    } else {
      drawRoundedRect(ctx, sx, sy - 11, 22, 22, 6);
      ctx.fillStyle = "#2563eb";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = '800 13px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.fillText("fx", sx + 11, sy + 0.5);
    }

    ctx.textAlign = "left";
    ctx.fillStyle = "#0f172a";
    ctx.font = '800 15px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(entry.title, gx + 52, gy + 21);

    ctx.fillStyle = "#475569";
    ctx.font = '600 13.5px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(entry.desc, gx + 52, gy + 43);
  });

  // Footer final
  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(
    "ATS KYNTUS GROUP · COPROD 2080 TELEMETRY · CAPTURE HD 2400×1720",
    padX,
    1686
  );

  ctx.textAlign = "right";
  ctx.fillText(`SECTEUR : ${regionLabel} · ${activityLabel}`, W - padX, 1686);

  // ========================================================
  // 7. EXPORT PNG + CHOIX DU DOSSIER PAR L'UTILISATEUR
  // ========================================================
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Échec de la génération du fichier PNG."));
    }, "image/png");
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const suggestedName = `COPROD_${region}_${type}_${dateStamp}.png`;

  const winWithPicker = window as unknown as WindowWithSavePicker;
  if (
    typeof winWithPicker.showSaveFilePicker === "function" &&
    window.isSecureContext
  ) {
    try {
      const fileHandle = await winWithPicker.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: "Image PNG Haute Définition",
            accept: { "image/png": [".png"] },
          },
        ],
      });
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      return "saved";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = suggestedName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

  return "downloaded";
}