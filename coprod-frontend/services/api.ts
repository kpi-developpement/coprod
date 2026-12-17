import {
  ApiErrorResponse,
  DashboardResponseDto,
  FailureAnalysisDto,
  ImportKind,
  ImportResponseDto,
  RegionFilter,
  StockAnalysisDto,
  StockRegionFilter,
  StockSituationDto,
  TypeFilter,
} from "@/types/coprod";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:7269/api";

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMsg = `Erreur HTTP ${response.status}`;
    try {
      const errBody: ApiErrorResponse = await response.json();
      if (errBody?.message) {
        errorMsg = errBody.message;
      }
    } catch {
      // Fallback si la réponse n'est pas JSON
    }
    throw new Error(errorMsg);
  }
  return response.json() as Promise<T>;
}

export async function uploadExcelFile(
  file: File,
  kind: ImportKind = "ACTIVITE"
): Promise<ImportResponseDto> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/imports/upload?kind=${kind}`, {
    method: "POST",
    body: formData,
  });

  return parseResponse<ImportResponseDto>(response);
}

export async function getImportBatches(
  kind: ImportKind = "ACTIVITE"
): Promise<ImportResponseDto[]> {
  const response = await fetch(`${API_BASE_URL}/imports?kind=${kind}`, {
    method: "GET",
    cache: "no-store",
  });

  return parseResponse<ImportResponseDto[]>(response);
}

export async function deleteImportBatch(batchId: number): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/imports/${batchId}`, {
    method: "DELETE",
  });

  return parseResponse<{ message: string }>(response);
}

export async function getDashboardStats(params: {
  batchId?: number | null;
  region: RegionFilter;
  type?: TypeFilter;
}): Promise<DashboardResponseDto> {
  const query = new URLSearchParams();

  if (params.batchId) {
    query.set("batchId", String(params.batchId));
  }
  query.set("region", params.region);

  if (params.type && params.type !== "ALL") {
    query.set("type", params.type);
  }

  const response = await fetch(`${API_BASE_URL}/dashboard?${query.toString()}`, {
    method: "GET",
    cache: "no-store",
  });

  return parseResponse<DashboardResponseDto>(response);
}
export async function getFailureAnalysis(params: {
  batchId?: number | null;
  region: RegionFilter;
  type?: TypeFilter;
  weeks?: number;
  semaines?: number[];
  societe?: string | null;
}): Promise<FailureAnalysisDto> {
  const query = new URLSearchParams();

  if (params.batchId) {
    query.set("batchId", String(params.batchId));
  }
  query.set("region", params.region);

  if (params.type && params.type !== "ALL") {
    query.set("type", params.type);
  }
  if (params.semaines && params.semaines.length > 0) {
    query.set("semaines", params.semaines.join(","));
  } else if (params.weeks) {
    query.set("weeks", String(params.weeks));
  }
  if (params.societe) {
    query.set("societe", params.societe);
  }

  const response = await fetch(`${API_BASE_URL}/dashboard/echecs?${query.toString()}`, {
    method: "GET",
    cache: "no-store",
  });

  return parseResponse<FailureAnalysisDto>(response);
}

export async function getStockAnalysis(params: {
  batchId?: number | null;
  region: StockRegionFilter;
  type: TypeFilter;
  societe?: string | null;
  /** Date repère ISO (yyyy-mm-dd) ; absente = la veille de l'export */
  dateRef?: string | null;
}): Promise<StockAnalysisDto> {
  const query = new URLSearchParams();
  if (params.batchId) query.set("batchId", String(params.batchId));
  if (params.region !== "ALL") query.set("region", params.region);
  if (params.type !== "ALL") query.set("type", params.type);
  if (params.societe) query.set("societe", params.societe);
  if (params.dateRef) query.set("dateRef", params.dateRef);

  const response = await fetch(`${API_BASE_URL}/stock?${query.toString()}`, {
    method: "GET",
    cache: "no-store",
  });

  return parseResponse<StockAnalysisDto>(response);
}

export async function saveStockSituation(
  numInter: string,
  situation: string
): Promise<StockSituationDto> {
  const response = await fetch(
    `${API_BASE_URL}/stock/situations/${encodeURIComponent(numInter)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ situation }),
    }
  );

  return parseResponse<StockSituationDto>(response);
}
