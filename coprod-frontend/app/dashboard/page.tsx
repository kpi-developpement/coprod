"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useScroll,
  useTransform,
} from "framer-motion";
import { AlertTriangle, FileSpreadsheet, Loader2, Sparkles } from "lucide-react";
import {
  deleteImportBatch,
  getDashboardStats,
  getFailureAnalysis,
  getImportBatches,
} from "@/services/api";
import {
  DashboardResponseDto,
  FailureAnalysisDto,
  ImportResponseDto,
  RegionFilter,
  TypeFilter,
} from "@/types/coprod";
import DashboardBackground from "./components/backgrounds/DashboardBackground";
import Sidebar from "./components/layout/Sidebar";
import Navbar from "./components/layout/Navbar";
import ExcelUploadZone from "./components/upload/ExcelUploadZone";
import RegionTypeSwitcher from "./components/filters/RegionTypeSwitcher";
import KpiGrid from "./components/cards/KpiGrid";
import WeeklyEvolutionChart from "./components/charts/WeeklyEvolutionChart";
import WeeklyStatsTable from "./components/tables/WeeklyStatsTable";
import FailureAnalysisSection from "./components/failures/FailureAnalysisSection";
import FloatingCommandShip from "./components/filters/FloatingCommandShip";
import {
  DEFAULT_PERIOD,
  FailurePeriod,
  periodShortLabel,
  periodToQuery,
} from "./components/failures/failureTheme";
import styles from "./dashboard.module.css";

const EMPTY_DASHBOARD: DashboardResponseDto = {
  batchId: null,
  fileName: null,
  uploadedAt: null,
  region: "REUNION",
  type: "RACC",
  kpis: {
    volumeTotal: 0,
    volumeOk: 0,
    tauxMoyen: 0,
    volumeMoyenSemaine: 0,
    volumeMax: 0,
    semaineMax: null,
    maxSemaine: null,
  },
  weeklyEvolution: [],
};

const EMPTY_FAILURES: FailureAnalysisDto = {
  batchId: null,
  fileName: null,
  uploadedAt: null,
  region: "REUNION",
  type: "RACC",
  societe: null,
  semaines: [],
  semainesDisponibles: [],
  societesDisponibles: [],
  weekly: [],
  totalInterventions: 0,
  totalEchecs: 0,
  tauxGlobal: 0,
  deltaPoints: null,
  porteurs: [],
  topCodes: [],
  detailCodes: [],
};

export default function DashboardPage() {
  const [region, setRegion] = useState<RegionFilter>("REUNION");
  const [type, setType] = useState<TypeFilter>("RACC");

  const [batches, setBatches] = useState<ImportResponseDto[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [dashboard, setDashboard] =
    useState<DashboardResponseDto>(EMPTY_DASHBOARD);

  const [failures, setFailures] = useState<FailureAnalysisDto>(EMPTY_FAILURES);
  const [failurePeriod, setFailurePeriod] = useState<FailurePeriod>(DEFAULT_PERIOD);
  const [failureSociete, setFailureSociete] = useState<string | null>(null);
  const [isFailuresLoading, setIsFailuresLoading] = useState<boolean>(true);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [showUploadZone, setShowUploadZone] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] =
    useState<boolean>(false);

  // Barre de filtres -> « vaisseau » flottant quand elle passe sous la navbar
  const switcherRef = useRef<HTMLDivElement | null>(null);
  const [shipVisible, setShipVisible] = useState<boolean>(false);
  const { scrollYProgress: switcherExit } = useScroll({
    target: switcherRef,
    offset: ["start 120px", "end 90px"],
  });
  const switcherScale = useTransform(switcherExit, [0, 1], [1, 0.9]);
  const switcherOpacity = useTransform(switcherExit, [0, 0.85, 1], [1, 0.35, 0]);

  useEffect(() => {
    const el = switcherRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShipVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { rootMargin: "-92px 0px 0px 0px", threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const loadBatches = useCallback(async () => {
    try {
      const list = await getImportBatches();
      setBatches(list);
      if (list.length === 0) {
        setShowUploadZone(true);
        setSelectedBatchId(null);
      } else {
        setSelectedBatchId((prev) =>
          prev && list.some((b) => b.batchId === prev) ? prev : list[0].batchId
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Impossible de joindre le moteur backend (port 7269).";
      setError(msg);
      setShowUploadZone(true);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getDashboardStats({
        batchId: selectedBatchId,
        region,
        type,
      });
      setDashboard(data);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Erreur lors de la synchronisation des indicateurs.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [selectedBatchId, region, type]);

  const loadFailures = useCallback(async () => {
    setIsFailuresLoading(true);
    try {
      const data = await getFailureAnalysis({
        batchId: selectedBatchId,
        region,
        type,
        societe: failureSociete,
        ...periodToQuery(failurePeriod),
      });
      setFailures(data);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Erreur lors du calcul de l'analyse des échecs.";
      setError(msg);
    } finally {
      setIsFailuresLoading(false);
    }
  }, [selectedBatchId, region, type, failurePeriod, failureSociete]);

  useEffect(() => {
    void loadFailures();
  }, [loadFailures]);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleUploadSuccess = async (result: ImportResponseDto) => {
    setSelectedBatchId(result.batchId);
    const updatedList = await getImportBatches();
    setBatches(updatedList);
  };

  const handleSelectPreset = (newRegion: RegionFilter, newType: TypeFilter) => {
    setRegion(newRegion);
    setType(newType);
  };

  const handleRegionChange = (newRegion: RegionFilter) => {
    setRegion(newRegion);
    if (newRegion === "MAYOTTE" && type === "SAV") {
      setType("RACC");
    }
  };

  const handleDeleteBatch = async (batchId: number) => {
    try {
      await deleteImportBatch(batchId);
      const updated = batches.filter((b) => b.batchId !== batchId);
      setBatches(updated);
      if (selectedBatchId === batchId) {
        setSelectedBatchId(updated.length > 0 ? updated[0].batchId : null);
      }
      if (updated.length === 0) {
        setShowUploadZone(true);
        setDashboard(EMPTY_DASHBOARD);
        setFailures(EMPTY_FAILURES);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Erreur lors de la suppression.";
      setError(msg);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className={styles.shell}>
      <DashboardBackground />

      <Sidebar
        region={region}
        type={type}
        batches={batches}
        selectedBatchId={selectedBatchId}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectPreset={handleSelectPreset}
        onSelectBatch={(id) => setSelectedBatchId(id)}
        onDeleteBatch={handleDeleteBatch}
      />

      <div className={styles.mainArea}>
        <Navbar
          activeFileName={dashboard.fileName}
          uploadedAt={dashboard.uploadedAt}
          isLoading={isLoading}
          showUploadZone={showUploadZone}
          onToggleUpload={() => setShowUploadZone((prev) => !prev)}
          onRefresh={() => {
            void loadDashboard();
            void loadFailures();
          }}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <main className={styles.content}>
          {/* Scanner Excel avec animation d'ouverture fluide */}
          <AnimatePresence initial={false}>
            {showUploadZone && (
              <motion.div
                key="upload-drawer"
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: "hidden" }}
              >
                <ExcelUploadZone onUploadSuccess={handleUploadSuccess} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Switcher Territoire & Activité (se transforme en vaisseau au scroll) */}
          <motion.div
            ref={switcherRef}
            style={{ scale: switcherScale, opacity: switcherOpacity, transformOrigin: "50% 0%" }}
          >
            <RegionTypeSwitcher
              region={region}
              type={type}
              onRegionChange={handleRegionChange}
              onTypeChange={setType}
            />
          </motion.div>

          <FloatingCommandShip
            visible={shipVisible}
            region={region}
            type={type}
            periodLabel={
              failures.semaines.length > 0
                ? periodShortLabel(failurePeriod, failures.semaines)
                : undefined
            }
            onRegionChange={handleRegionChange}
            onTypeChange={setType}
          />

          {/* Erreur réseau / API */}
          {error && (
            <div className={styles.errorBanner} role="alert">
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* État vide si aucun fichier injecté */}
          {!isLoading && !dashboard.batchId && !error ? (
            <div className={styles.emptyHero}>
              <div className={styles.emptyOrb}>
                <FileSpreadsheet size={36} />
              </div>
              <span className={styles.emptyKicker}>
                <Sparkles size={13} />
                SYSTÈME PRÊT POUR INJECTION
              </span>
              <h2>Aucune matrice COPROD chargée</h2>
              <p>
                Glissez votre export Excel (ex: <code>Suivi CEM.xlsx</code>) dans le
                scanner ci-dessus pour activer la télémétrie temps réel Réunion &amp;
                Mayotte.
              </p>
            </div>
          ) : (
            <>
              {/* Grille 5 KPI Cards 3D */}
              <div className={isLoading ? styles.loadingDimmed : undefined}>
                <KpiGrid kpis={dashboard.kpis} type={type} />
              </div>

              {isLoading && (
                <div className={styles.syncIndicator}>
                  <Loader2 size={14} className={styles.spinner} />
                  <span>SYNCHRONISATION TELEMETRY...</span>
                </div>
              )}

              {/* Graphique Hebdomadaire 3D + Capture HD */}
              <WeeklyEvolutionChart
                data={dashboard.weeklyEvolution}
                kpis={dashboard.kpis}
                fileName={dashboard.fileName}
                region={region}
                type={type}
                semaineMax={dashboard.kpis.semaineMax}
              />

              {/* Analyse des échecs : évolution, porteurs, top codes */}
              <FailureAnalysisSection
                data={failures}
                type={type}
                period={failurePeriod}
                onPeriodChange={setFailurePeriod}
                societe={failureSociete}
                onSocieteChange={setFailureSociete}
                isLoading={isFailuresLoading}
              />

              {/* Matrice Chiffrée Interactive */}
              <WeeklyStatsTable
                data={dashboard.weeklyEvolution}
                semaineMax={dashboard.kpis.semaineMax}
                type={type}
              />
            </>
          )}
        </main>
      </div>
    </div>
    </MotionConfig>
  );
}