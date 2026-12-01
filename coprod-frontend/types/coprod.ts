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