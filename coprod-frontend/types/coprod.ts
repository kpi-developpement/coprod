export type RegionFilter = "REUNION" | "MAYOTTE";
export type TypeFilter = "RACC" | "SAV" | "ALL";

export interface ImportResponseDto {
  batchId: number;
  fileName: string;
  totalRowsInserted: number;
  processingTimeMs: number;
  uploadedAt: string;
  message: string;
}

export interface KpiSummaryDto {
  volumeTotal: number;
  volumeOk: number;
  tauxMoyen: number;
  volumeMoyenSemaine: number;
  volumeMax: number;
  semaineMax: number | null;
  maxSemaine: number | null;
}

export interface WeeklyStatDto {
  semaine: number;
  label: string;
  volumeTotal: number;
  volumeOk: number;
  taux: number;
}

export interface DashboardResponseDto {
  batchId: number | null;
  fileName: string | null;
  uploadedAt: string | null;
  region: string;
  type: string;
  kpis: KpiSummaryDto;
  weeklyEvolution: WeeklyStatDto[];
}

export interface ApiErrorResponse {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
}
/* ===== Analyse des échecs (cahier ATS / SFR) ===== */

export interface WeeklyFailureDto {
  semaine: number;
  label: string;
  interventions: number;
  echecs: number;
  tauxEchec: number;
}

export interface PorteurStatDto {
  porteur: string;
  label: string;
  codes: string[];
  total: number;
  part: number;
}

export interface FailureCodeStatDto {
  code: string;
  label: string;
  libelle: string | null;
  porteur: string | null;
  parSemaine: number[];
  total: number;
  part: number;
  autres: boolean;
  codesInclus: string[];
}

export interface FailureAnalysisDto {
  batchId: number | null;
  fileName: string | null;
  uploadedAt: string | null;
  region: string;
  type: string;
  societe: string | null;
  semaines: number[];
  semainesDisponibles: number[];
  societesDisponibles: string[];
  weekly: WeeklyFailureDto[];
  totalInterventions: number;
  totalEchecs: number;
  tauxGlobal: number;
  deltaPoints: number | null;
  porteurs: PorteurStatDto[];
  topCodes: FailureCodeStatDto[];
  detailCodes: FailureCodeStatDto[];
}
