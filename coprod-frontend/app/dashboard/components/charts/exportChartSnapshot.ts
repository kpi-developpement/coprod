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

export function computeNiceVolumeMax(rawMax: number): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 100;
  const padded = rawMax * 1.15;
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

function formatNum(n: number): string {
  return Math.round(n).toLocaleString("fr-FR");
}

function formatPct(n: number): string {
  return `${n.toFixed(1).replace(".", ",")} %`;
}

export async function exportDetailedChartImage(
  options: ExportChartOptions
): Promise<ExportResultStatus> {
  const { data, kpis, region, type, fileName } = options;

  const W = 2400;
  const H = 1480;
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
  // 1. FOND CÉRAMIQUE ARCHITECTURAL 2080
  // ========================================================
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#ffffff");
  bgGrad.addColorStop(0.55, "#f8f9fc");
  bgGrad.addColorStop(1, "#fff1f2");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural grid
  ctx.strokeStyle = "rgba(15, 23, 42, 0.032)";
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
  topBarGrad.addColorStop(0, "#9f1239");
  topBarGrad.addColorStop(0.5, "#e11d48");
  topBarGrad.addColorStop(1, "#fb7185");
  ctx.fillStyle = topBarGrad;
  ctx.fillRect(0, 0, W, 10);

  // ========================================================
  // 2. HEADER EXÉCUTIF COPROD ATS
  // ========================================================
  const padX = 72;

  // Emblem ATS
  drawRoundedRect(ctx, padX, 42, 86, 86, 22);
  const emblemGrad = ctx.createLinearGradient(padX, 42, padX + 86, 128);
  emblemGrad.addColorStop(0, "#e11d48");
  emblemGrad.addColorStop(1, "#9f1239");
  ctx.fillStyle = emblemGrad;
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = '800 30px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ATS", padX + 43, 86);

  // Titre & Sous-titre
  ctx.textAlign = "left";
  ctx.fillStyle = "#e11d48";
  ctx.font = '800 18px "JetBrains Mono", monospace';
  ctx.fillText(
    `KYNTUS GROUP · RAPPORT HEBDOMADAIRE COPROD · ${periodLabel}`,
    padX + 110,
    60
  );

  ctx.fillStyle = "#090d16";
  ctx.font = '800 40px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText(
    `ÉVOLUTION HEBDOMADAIRE — ACTIVITÉ ${activityLabel}`,
    padX + 110,
    102
  );

  // Badges droite (Territoire + Date)
  ctx.textAlign = "right";
  const pillW = 290;
  const pillX = W - padX - pillW;
  drawRoundedRect(ctx, pillX, 44, pillW, 44, 22);
  ctx.fillStyle = "#fff1f2";
  ctx.fill();
  ctx.strokeStyle = "rgba(225, 29, 72, 0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#be123c";
  ctx.font = '800 20px "JetBrains Mono", monospace';
  ctx.textAlign = "center";
  ctx.fillText(regionLabel, pillX + pillW / 2, 67);

  ctx.textAlign = "right";
  ctx.fillStyle = "#64748b";
  ctx.font = '600 17px "JetBrains Mono", monospace';
  const sourceInfo = fileName
    ? `${fileName}  ·  Exporté le ${nowStr}`
    : `Exporté le ${nowStr}`;
  ctx.fillText(sourceInfo, W - padX, 114);

  // ========================================================
  // 3. STRIP DES 5 CARTES KPI
  // ========================================================
  const kpiY = 160;
  const kpiH = 148;
  const kpiGap = 24;
  const kpiW = (W - padX * 2 - kpiGap * 4) / 5;

  const tauxTitle =
    type === "SAV"
      ? "TAUX SAV MOYEN"
      : type === "RACC"
      ? "TAUX RACC MOYEN"
      : "TAUX GLOBAL MOYEN";

  const kpiItems = [
    {
      code: "KPI-01",
      title: "VOLUME TOTAL",
      value: formatNum(kpis.volumeTotal),
      sub: "Interventions totales",
      color: "#e11d48",
      soft: "#fff1f2",
    },
    {
      code: "KPI-02",
      title: "VOLUME OK",
      value: formatNum(kpis.volumeOk),
      sub: "Clôture terminée",
      color: "#059669",
      soft: "#ecfdf5",
    },
    {
      code: "KPI-03",
      title: tauxTitle,
      value: formatPct(kpis.tauxMoyen),
      sub: "Taux global pondéré",
      color: "#ea580c",
      soft: "#fff7ed",
    },
    {
      code: "KPI-04",
      title: "VOLUME MOYEN / SEM.",
      value: kpis.volumeMoyenSemaine.toLocaleString("fr-FR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
      sub: kpis.maxSemaine
        ? `Moyenne S1 → S${kpis.maxSemaine}`
        : "Interventions / sem.",
      color: "#2563eb",
      soft: "#eff6ff",
    },
    {
      code: "KPI-05",
      title: "VOLUME MAX",
      value: formatNum(kpis.volumeMax),
      sub: kpis.semaineMax
        ? `Pic d'activité · S${kpis.semaineMax}`
        : "Pic hebdomadaire",
      color: "#7c3aed",
      soft: "#f5f3ff",
    },
  ];

  kpiItems.forEach((item, idx) => {
    const x = padX + idx * (kpiW + kpiGap);

    // Shadow + Card Surface
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.07)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    drawRoundedRect(ctx, x, kpiY, kpiW, kpiH, 20);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, x, kpiY, kpiW, kpiH, 20);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Accent bar gauche
    drawRoundedRect(ctx, x, kpiY + 18, 6, kpiH - 36, 4);
    ctx.fillStyle = item.color;
    ctx.fill();

    // Code pill
    drawRoundedRect(ctx, x + 22, kpiY + 18, 86, 26, 8);
    ctx.fillStyle = item.soft;
    ctx.fill();
    ctx.fillStyle = item.color;
    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.fillText(item.code, x + 65, kpiY + 32);

    // Label
    ctx.textAlign = "left";
    ctx.fillStyle = "#475569";
    ctx.font = '800 15px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(item.title, x + 22, kpiY + 64);

    // Big Value
    ctx.fillStyle = "#090d16";
    ctx.font = '800 44px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(item.value, x + 22, kpiY + 106);

    // Sublabel
    ctx.fillStyle = "#64748b";
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText(item.sub, x + 22, kpiY + 132);
  });

  // ========================================================
  // 4. CARTE GRAPHIQUE ULTRA-DÉTAILLÉE (AXES X + Y + VALEURS)
  // ========================================================
  const chartCardX = padX;
  const chartCardY = 336;
  const chartCardW = W - padX * 2;
  const chartCardH = 918;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.07)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, chartCardX, chartCardY, chartCardW, chartCardH, 26);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, chartCardX, chartCardY, chartCardW, chartCardH, 26);
  ctx.strokeStyle = "rgba(225, 29, 72, 0.16)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Légende interne
  const legendY = chartCardY + 46;
  let legendX = chartCardX + 42;
  const legendItems = [
    { label: "VOLUME TOTAL", color: "#e11d48", type: "box" as const },
    { label: "VOLUME OK", color: "#059669", type: "box" as const },
    ...(kpis.semaineMax
      ? [
          {
            label: `PIC MAX (S${kpis.semaineMax})`,
            color: "#7c3aed",
            type: "box" as const,
          },
        ]
      : []),
    { label: `COURBE % ${activityLabel}`, color: "#059669", type: "line" as const },
  ];

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  legendItems.forEach((leg) => {
    if (leg.type === "box") {
      drawRoundedRect(ctx, legendX, legendY - 9, 18, 18, 5);
      ctx.fillStyle = leg.color;
      ctx.fill();
      legendX += 28;
    } else {
      ctx.fillStyle = leg.color;
      ctx.fillRect(legendX, legendY - 2.5, 28, 5);
      ctx.beginPath();
      ctx.arc(legendX + 14, legendY, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = leg.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      legendX += 38;
    }
    ctx.fillStyle = "#334155";
    ctx.font = '800 17px "JetBrains Mono", monospace';
    ctx.fillText(leg.label, legendX, legendY);
    legendX += ctx.measureText(leg.label).width + 42;
  });

  // Sous-titre d'unités à droite de la légende
  ctx.textAlign = "right";
  ctx.fillStyle = "#64748b";
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(
    "AXE GAUCHE : INTERVENTIONS   |   AXE DROIT : % RÉALISATION",
    chartCardX + chartCardW - 42,
    legendY
  );

  // Dimensions exactes de la zone de tracé
  const plotLeft = chartCardX + 118;
  const plotRight = chartCardX + chartCardW - 118;
  const plotTop = chartCardY + 128;
  const plotBottom = chartCardY + chartCardH - 118;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const rawMaxVol = Math.max(
    ...data.map((d) => Math.max(d.volumeTotal, d.volumeOk)),
    1
  );
  const niceYMax = computeNiceVolumeMax(rawMaxVol);

  // Grilles horizontales + Axe Y Gauche (Volumes) + Axe Y Droite (%)
  const gridSteps = 4;
  for (let s = 0; s <= gridSteps; s++) {
    const ratio = s / gridSteps;
    const y = plotBottom - ratio * plotH;

    // Ligne horizontale
    ctx.beginPath();
    ctx.setLineDash(s === 0 ? [] : [8, 8]);
    ctx.strokeStyle =
      s === 0 ? "rgba(225, 29, 72, 0.35)" : "rgba(15, 23, 42, 0.09)";
    ctx.lineWidth = s === 0 ? 2.5 : 1.5;
    ctx.moveTo(plotLeft, y);
    ctx.lineTo(plotRight, y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Valeur Axe Y Gauche (Volume)
    const volTick = Math.round(niceYMax * ratio);
    ctx.textAlign = "right";
    ctx.fillStyle = "#334155";
    ctx.font = '800 19px "JetBrains Mono", monospace';
    ctx.fillText(formatNum(volTick), plotLeft - 20, y);

    // Valeur Axe Y Droite (%)
    const pctTick = Math.round(ratio * 100);
    ctx.textAlign = "left";
    ctx.fillStyle = "#059669";
    ctx.font = '800 19px "JetBrains Mono", monospace';
    ctx.fillText(`${pctTick}%`, plotRight + 20, y);
  }

  // Titres verticaux des axes Y
  ctx.save();
  ctx.translate(chartCardX + 32, plotTop + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e11d48";
  ctx.font = '800 16px "JetBrains Mono", monospace';
  ctx.fillText("VOLUMES (INTERVENTIONS)", 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(chartCardX + chartCardW - 30, plotTop + plotH / 2);
  ctx.rotate(Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillStyle = "#059669";
  ctx.font = '800 16px "JetBrains Mono", monospace';
  ctx.fillText(`TAUX % ${activityLabel}`, 0, 0);
  ctx.restore();

  // Tracé des barres + courbe + chiffres détaillés
  const count = Math.max(data.length, 1);
  const slotW = plotW / count;
  const isDense = count > 26;
  const barGap = Math.max(3, Math.min(8, slotW * 0.08));
  const barW = Math.max(8, Math.min(34, (slotW * 0.72 - barGap) / 2));

  const curvePts: Array<{ x: number; y: number; taux: number; isPeak: boolean }> =
    [];

  // 4A. Aura colonne Pic Max + Barres + Labels Volumes
  data.forEach((row, idx) => {
    const centerX = plotLeft + (idx + 0.5) * slotW;
    const isPeak = kpis.semaineMax !== null && row.semaine === kpis.semaineMax;

    // Mise en valeur verticale de la semaine Pic Max
    if (isPeak) {
      drawRoundedRect(
        ctx,
        centerX - slotW * 0.46,
        plotTop - 16,
        slotW * 0.92,
        plotH + 16,
        14
      );
      ctx.fillStyle = "rgba(124, 58, 237, 0.07)";
      ctx.fill();
    }

    const totalH = Math.max(4, (row.volumeTotal / niceYMax) * plotH);
    const okH = Math.max(4, (row.volumeOk / niceYMax) * plotH);

    const totalX = centerX - barW - barGap / 2;
    const okX = centerX + barGap / 2;
    const totalY = plotBottom - totalH;
    const okY = plotBottom - okH;

    // Barre Volume Total (Crimson ou Violet Pic Max)
    const totalGrad = ctx.createLinearGradient(0, totalY, 0, plotBottom);
    if (isPeak) {
      totalGrad.addColorStop(0, "#7c3aed");
      totalGrad.addColorStop(1, "#a78bfa");
    } else {
      totalGrad.addColorStop(0, "#e11d48");
      totalGrad.addColorStop(1, "#fb7185");
    }
    drawRoundedRect(ctx, totalX, totalY, barW, totalH, Math.min(8, barW / 2));
    ctx.fillStyle = totalGrad;
    ctx.fill();

    // Barre Volume OK (Emerald)
    const okGrad = ctx.createLinearGradient(0, okY, 0, plotBottom);
    okGrad.addColorStop(0, "#059669");
    okGrad.addColorStop(1, "#34d399");
    drawRoundedRect(ctx, okX, okY, barW, okH, Math.min(8, barW / 2));
    ctx.fillStyle = okGrad;
    ctx.fill();

    // Chiffres exacts des barres (Total & OK) — 100% lisibles
    const valFontSize = isDense ? 13 : count > 18 ? 15 : 17;
    ctx.font = `800 ${valFontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = "center";

    // Label Volume Total au-dessus de la barre Total
    ctx.fillStyle = isPeak ? "#6d28d9" : "#be123c";
    if (isDense) {
      ctx.save();
      ctx.translate(totalX + barW / 2, totalY - 8);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "left";
      ctx.fillText(String(row.volumeTotal), 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(String(row.volumeTotal), totalX + barW / 2, totalY - 14);
    }

    // Label Volume OK au-dessus (ou dans) la barre OK
    ctx.fillStyle = "#047857";
    if (isDense) {
      ctx.save();
      ctx.translate(okX + barW / 2, okY - 8);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "left";
      ctx.fillText(String(row.volumeOk), 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(String(row.volumeOk), okX + barW / 2, okY - 14);
    }

    // Label Axe X (Semaine)
    const xFontSize = count > 34 ? 15 : count > 22 ? 17 : 19;
    ctx.textAlign = "center";
    ctx.fillStyle = isPeak ? "#7c3aed" : "#334155";
    ctx.font = `800 ${xFontSize}px "JetBrains Mono", monospace`;
    ctx.fillText(row.label, centerX, plotBottom + 32);

    // Badge Pic Max sous l'axe X
    if (isPeak) {
      drawRoundedRect(ctx, centerX - 38, plotBottom + 50, 76, 24, 12);
      ctx.fillStyle = "#7c3aed";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.fillText("PIC MAX", centerX, plotBottom + 63);
    }

    // Coordonnée courbe %
    const rateRatio = Math.min(100, Math.max(0, row.taux)) / 100;
    const rateY = plotBottom - rateRatio * plotH;
    curvePts.push({ x: centerX, y: rateY, taux: row.taux, isPeak });
  });

  // 4B. Courbe lissée % avec Glow Émeraude
  if (curvePts.length >= 2) {
    ctx.save();
    ctx.shadowColor = "rgba(5, 150, 105, 0.35)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.strokeStyle = "#059669";
    ctx.lineWidth = 4.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(curvePts[0].x, curvePts[0].y);
    for (let i = 0; i < curvePts.length - 1; i++) {
      const curr = curvePts[i];
      const next = curvePts[i + 1];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
    }
    const last = curvePts[curvePts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
    ctx.restore();
  }

  // 4C. Points + Badges % sur chaque semaine
  curvePts.forEach((pt, idx) => {
    // Point circulaire
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.isPeak ? 8 : 6.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = pt.isPeak ? "#7c3aed" : "#059669";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Pilule % lisible (décalage vertical alterné si très dense)
    const staggerY = isDense && idx % 2 === 1 ? -46 : -24;
    const badgeY = Math.max(plotTop - 36, pt.y + staggerY);
    const pctText = `${Math.round(pt.taux)}%`;
    const pillWidth = isDense ? 46 : 56;
    const pillHeight = 24;

    drawRoundedRect(
      ctx,
      pt.x - pillWidth / 2,
      badgeY - pillHeight / 2,
      pillWidth,
      pillHeight,
      10
    );
    ctx.fillStyle =
      pt.taux >= 75
        ? "#ecfdf5"
        : pt.taux >= 65
        ? "#fff7ed"
        : "#fff1f2";
    ctx.fill();
    ctx.strokeStyle =
      pt.taux >= 75
        ? "rgba(5, 150, 105, 0.45)"
        : pt.taux >= 65
        ? "rgba(234, 88, 12, 0.45)"
        : "rgba(225, 29, 72, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle =
      pt.taux >= 75 ? "#047857" : pt.taux >= 65 ? "#c2410c" : "#be123c";
    ctx.font = `800 ${isDense ? 13 : 14}px "JetBrains Mono", monospace`;
    ctx.fillText(pctText, pt.x, badgeY + 0.5);
  });

  // ========================================================
  // 5. BANDEAU SYNTHÈSE EXÉCUTIVE EN BAS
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

  const stripY = 1280;
  const stripH = 124;
  const stripGap = 24;
  const stripW = (W - padX * 2 - stripGap * 3) / 4;

  const insights = [
    {
      label: "MEILLEURE PERFORMANCE",
      value: bestWeek
        ? `${bestWeek.label}  ·  ${formatPct(bestWeek.taux)}`
        : "N/A",
      detail: bestWeek
        ? `${formatNum(bestWeek.volumeOk)} OK sur ${formatNum(bestWeek.volumeTotal)} inter.`
        : "",
      color: "#059669",
    },
    {
      label: "POINT D'ATTENTION (MIN)",
      value: worstWeek
        ? `${worstWeek.label}  ·  ${formatPct(worstWeek.taux)}`
        : "N/A",
      detail: worstWeek
        ? `${formatNum(worstWeek.volumeOk)} OK sur ${formatNum(worstWeek.volumeTotal)} inter.`
        : "",
      color: "#ea580c",
    },
    {
      label: "TOTAL ÉCHECS / NON-CLOS",
      value: `${formatNum(totalEchecs)}  (${formatPct(tauxEchec)})`,
      detail: `Sur ${formatNum(kpis.volumeTotal)} interventions analysées`,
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
    drawRoundedRect(ctx, x, stripY, stripW, stripH, 18);
    ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawRoundedRect(ctx, x + 20, stripY + 18, 36, 5, 3);
    ctx.fillStyle = ins.color;
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.fillText(ins.label, x + 20, stripY + 42);

    ctx.fillStyle = "#090d16";
    ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(ins.value, x + 20, stripY + 76);

    ctx.fillStyle = "#475569";
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(ins.detail, x + 20, stripY + 104);
  });

  // Footer
  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(
    "ATS KYNTUS GROUP · COPROD 2080 TELEMETRY · CAPTURE HD 2400×1480",
    padX,
    1446
  );

  ctx.textAlign = "right";
  ctx.fillText(`SECTEUR : ${regionLabel} · ${activityLabel}`, W - padX, 1446);

  // ========================================================
  // 6. EXPORT PNG + CHOIX DU DOSSIER PAR L'UTILISATEUR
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
      // Si la boîte de dialogue native échoue, basculer sur téléchargement direct
    }
  }

  // Fallback universel (téléchargement automatique)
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