export type RegionFilter = "REUNION" | "MAYOTTE";
export type TypeFilter = "RACC" | "SAV" | "ALL";
/** Le stock non clos peut se lire tous territoires confondus */
export type StockRegionFilter = RegionFilter | "ALL";

/** Nature du fichier injecté */
export type ImportKind = "ACTIVITE" | "STOCK_NON_CLOS";

export interface ImportResponseDto {
  batchId: number;
  fileName: string;
  totalRowsInserted: number;
  processingTimeMs: number;
  uploadedAt: string;
  kind?: ImportKind;
  exportDate?: string | null;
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

/* ===== Stock non clos (cahier « Suivi hebdomadaire des non clos ») ===== */

export type StockTrancheCode = "LT5" | "GT5" | "GT15" | "GT30" | "GT60" | "SANS_DATE";

export interface StockTrancheDto {
  code: StockTrancheCode;
  label: string;
  minJours: number | null;
  maxJours: number | null;
  racc: number;
  sav: number;
  autres: number;
  total: number;
  part: number;
}

export interface StockStatutDto {
  statut: string;
  total: number;
  part: number;
}

export interface StockDossierDto {
  numInter: string | null;
  type: string | null;
  region: string | null;
  statut: string | null;
  societe: string | null;
  technicien: string | null;
  dateRdv: string | null;
  anciennete: number | null;
  tranche: StockTrancheCode;
  commentaire: string | null;
  situation: string | null;
  situationMaj: string | null;
}

export interface StockSnapshotDto {
  batchId: number;
  fileName: string;
  dateReference: string;
  semaine: number;
  label: string;
  total: number;
  racc: number;
  sav: number;
  sup15: number;
  sup30: number;
  courant: boolean;
}

export interface StockSituationDto {
  numInter: string;
  situation: string | null;
  updatedAt: string | null;
}

export interface StockAnalysisDto {
  batchId: number | null;
  fileName: string | null;
  uploadedAt: string | null;
  exportDate: string | null;
  dateReference: string | null;
  dateReferenceDefaut: string | null;
  region: string;
  type: string;
  societe: string | null;
  societesDisponibles: string[];
  totalStock: number;
  totalRacc: number;
  totalSav: number;
  totalAutres: number;
  partRacc: number;
  partSav: number;
  ancienneteSup15: number;
  partSup15: number;
  ancienneteSup30: number;
  partSup30: number;
  sansDate: number;
  premieresTranches: number;
  partPremieresTranches: number;
  ancienneteMoyenne: number | null;
  tranches: StockTrancheDto[];
  statuts: StockStatutDto[];
  dossiers: StockDossierDto[];
  historique: StockSnapshotDto[];
  backlogMoyen: number | null;
  deltaPrecedent: number | null;
}
