"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  ClipboardList,
  Hourglass,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  deleteImportBatch,
  getImportBatches,
  getStockAnalysis,
} from "@/services/api";
import {
  ImportResponseDto,
  StockAnalysisDto,
  StockRegionFilter,
  StockTrancheCode,
  TypeFilter,
} from "@/types/coprod";
import DashboardBackground from "../components/backgrounds/DashboardBackground";
import Sidebar from "../components/layout/Sidebar";
import Navbar from "../components/layout/Navbar";
import ExcelUploadZone from "../components/upload/ExcelUploadZone";
import RegionTypeSwitcher, { SwitcherGroup } from "../components/filters/RegionTypeSwitcher";
import RocketDock from "../components/filters/RocketDock";
import StockKpiGrid from "../components/stock/StockKpiGrid";
import StockAging3D from "../components/stock/StockAging3D";
import StockReportSection, { TrancheFocus } from "../components/stock/StockReportSection";
import {
  ROCKET_STOCK_REGIONS,
  STOCK_REGIONS,
  fmtDate,
} from "../components/stock/stockTheme";
import dash from "../dashboard.module.css";
import styles from "./stock.module.css";

const EMPTY_STOCK: StockAnalysisDto = {
  batchId: null,
  fileName: null,
  uploadedAt: null,
  exportDate: null,
  dateReference: null,
  dateReferenceDefaut: null,
  region: "ALL",
  type: "ALL",
  societe: null,
  societesDisponibles: [],
  totalStock: 0,
  totalRacc: 0,
  totalSav: 0,
  totalAutres: 0,
  partRacc: 0,
  partSav: 0,
  ancienneteSup15: 0,
  partSup15: 0,
  ancienneteSup30: 0,
  partSup30: 0,
  sansDate: 0,
  premieresTranches: 0,
  partPremieresTranches: 0,
  ancienneteMoyenne: null,
  tranches: [],
  statuts: [],
  dossiers: [],
  historique: [],
  backlogMoyen: null,
  deltaPrecedent: null,
};

export default function StockPage() {
  const [region, setRegion] = useState<StockRegionFilter>("ALL");
  const [type, setType] = useState<TypeFilter>("ALL");
  const [societe, setSociete] = useState<string | null>(null);
  const [dateRef, setDateRef] = useState<string | null>(null);

  const [batches, setBatches] = useState<ImportResponseDto[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [stock, setStock] = useState<StockAnalysisDto>(EMPTY_STOCK);
  const [reloadToken, setReloadToken] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showUploadZone, setShowUploadZone] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [focus, setFocus] = useState<TrancheFocus | null>(null);

  // Barre de filtres -> fusée au scroll (même comportement que la page Production)
  const switcherRef = useRef<HTMLDivElement | null>(null);
  const [shipVisible, setShipVisible] = useState(false);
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
      ([entry]) => setShipVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { rootMargin: "-92px 0px 0px 0px", threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Injections « Non clos » disponibles
  useEffect(() => {
    let ignore = false;
    getImportBatches("STOCK_NON_CLOS")
      .then((list) => {
        if (ignore) return;
        setBatches(list);
        if (list.length === 0) {
          setShowUploadZone(true);
          setSelectedBatchId(null);
        } else {
          setSelectedBatchId((prev) =>
            prev && list.some((b) => b.batchId === prev) ? prev : list[0].batchId
          );
        }
      })
      .catch((err) => {
        if (ignore) return;
        setError(err instanceof Error ? err.message : "Impossible de joindre le moteur backend (port 7269).");
        setShowUploadZone(true);
      });
    return () => {
      ignore = true;
    };
  }, []);

  // Calcul du stock : une requête par combinaison de filtres, les réponses périmées sont ignorées
  const queryKey = [selectedBatchId, region, type, societe, dateRef, reloadToken].join("|");
  const isLoading = loadedKey !== queryKey;

  useEffect(() => {
    let ignore = false;
    getStockAnalysis({ batchId: selectedBatchId, region, type, societe, dateRef })
      .then((data) => {
        if (ignore) return;
        setStock(data);
        setError(null);
      })
      .catch((err) => {
        if (!ignore) setError(err instanceof Error ? err.message : "Erreur lors du calcul du stock non clos.");
      })
      .finally(() => {
        if (!ignore) setLoadedKey(queryKey);
      });
    return () => {
      ignore = true;
    };
  }, [queryKey, selectedBatchId, region, type, societe, dateRef]);

  const selectBatch = (id: number | null) => {
    setSelectedBatchId(id);
    setDateRef(null); // nouvelle injection -> date repère = veille de son export
  };

  const handleUploadSuccess = async (result: ImportResponseDto) => {
    selectBatch(result.batchId);
    setBatches(await getImportBatches("STOCK_NON_CLOS"));
  };

  const handleDeleteBatch = async (batchId: number) => {
    try {
      await deleteImportBatch(batchId);
      const updated = batches.filter((b) => b.batchId !== batchId);
      setBatches(updated);
      if (selectedBatchId === batchId) selectBatch(updated.length > 0 ? updated[0].batchId : null);
      if (updated.length === 0) {
        setShowUploadZone(true);
        setStock(EMPTY_STOCK);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la suppression.");
    }
  };

  // Situation enregistrée : mise à jour locale, sans recharger tout le stock
  const handleSituationSaved = (numInter: string, situation: string | null, updatedAt: string | null) => {
    setStock((prev) => ({
      ...prev,
      dossiers: prev.dossiers.map((d) =>
        d.numInter === numInter ? { ...d, situation, situationMaj: updatedAt } : d
      ),
    }));
  };

  // Clic sur une colonne 3D > 15 j : on ouvre et on fait défiler jusqu'à la liste
  const handleSelectTranche = (code: StockTrancheCode) => {
    setFocus({ code, nonce: Date.now() });
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById(`dossiers-${code}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
      )
    );
  };

  const isCustomRef = Boolean(dateRef) && dateRef !== stock.dateReferenceDefaut;
  const hasFilters = region !== "ALL" || type !== "ALL" || Boolean(societe) || isCustomRef;
  const resetFilters = () => {
    setRegion("ALL");
    setType("ALL");
    setSociete(null);
    setDateRef(null);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className={dash.shell}>
        <DashboardBackground />

        <Sidebar
          region={region}
          type={type}
          batches={batches}
          selectedBatchId={selectedBatchId}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onSelectPreset={(r, t) => {
            setRegion(r);
            setType(t);
          }}
          onSelectBatch={(id) => selectBatch(id)}
          onDeleteBatch={handleDeleteBatch}
        />

        <div className={dash.mainArea}>
          <Navbar
            activeFileName={stock.fileName}
            uploadedAt={stock.uploadedAt}
            isLoading={isLoading}
            showUploadZone={showUploadZone}
            onToggleUpload={() => setShowUploadZone((prev) => !prev)}
            onRefresh={() => setReloadToken((t) => t + 1)}
            onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
            subtitle="Stock non clos — ancienneté & suivi des dossiers"
          />

          <main className={dash.content}>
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
                  <ExcelUploadZone kind="STOCK_NON_CLOS" onUploadSuccess={handleUploadSuccess} />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Filtres : territoire, activité, société, date repère */}
            <motion.div
              ref={switcherRef}
              style={{ scale: switcherScale, opacity: switcherOpacity, transformOrigin: "50% 0%" }}
            >
              <RegionTypeSwitcher<StockRegionFilter>
                region={region}
                type={type}
                regions={STOCK_REGIONS}
                onRegionChange={setRegion}
                onTypeChange={setType}
              >
                <SwitcherGroup icon={<Building2 size={13} />} label="SOCIÉTÉ">
                  <select
                    className={styles.select}
                    value={societe ?? ""}
                    onChange={(e) => setSociete(e.target.value || null)}
                    aria-label="Filtrer par société"
                  >
                    <option value="">Toutes</option>
                    {stock.societesDisponibles.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    {societe && !stock.societesDisponibles.includes(societe) && (
                      <option value={societe}>{societe}</option>
                    )}
                  </select>
                </SwitcherGroup>

                <SwitcherGroup icon={<CalendarClock size={13} />} label="DATE REPÈRE">
                  <span className={styles.dateWrap}>
                    <input
                      type="date"
                      className={`${styles.dateInput} ${isCustomRef ? styles.dateInputCustom : ""}`}
                      value={dateRef ?? stock.dateReference ?? ""}
                      max="2100-12-31"
                      onChange={(e) => setDateRef(e.target.value || null)}
                      aria-label="Date repère du calcul d'ancienneté"
                      title="Par défaut : la veille de l'export"
                    />
                    <AnimatePresence>
                      {isCustomRef && (
                        <motion.button
                          type="button"
                          className={styles.dateReset}
                          onClick={() => setDateRef(null)}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          whileTap={{ scale: 0.92 }}
                          title={`Revenir à la veille de l'export (${fmtDate(stock.dateReferenceDefaut)})`}
                        >
                          Veille de l&apos;export
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </span>
                </SwitcherGroup>

                <AnimatePresence>
                  {hasFilters && (
                    <motion.button
                      type="button"
                      className={styles.resetBtn}
                      onClick={resetFilters}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      whileTap={{ scale: 0.94 }}
                    >
                      <RotateCcw size={13} /> Réinitialiser
                    </motion.button>
                  )}
                </AnimatePresence>
              </RegionTypeSwitcher>
            </motion.div>

            <RocketDock<StockRegionFilter>
              visible={shipVisible}
              region={region}
              type={type}
              regions={ROCKET_STOCK_REGIONS}
              periodLabel={stock.dateReference ? `au ${fmtDate(stock.dateReference).slice(0, 5)}` : undefined}
              anchor={{ id: "suivi-non-clos", label: "Suivi des dossiers", icon: ClipboardList }}
              isTypeDisabled={() => false}
              onRegionChange={setRegion}
              onTypeChange={setType}
            />

            {error && (
              <div className={dash.errorBanner} role="alert">
                <AlertTriangle size={18} />
                <span>{error}</span>
              </div>
            )}

            {!isLoading && !stock.batchId && !error ? (
              <div className={dash.emptyHero}>
                <div className={dash.emptyOrb}>
                  <Hourglass size={36} />
                </div>
                <span className={dash.emptyKicker}>
                  <Sparkles size={13} />
                  STOCK NON CLOS EN ATTENTE
                </span>
                <h2>Aucun export « Non clos » chargé</h2>
                <p>
                  Glissez l&apos;export des interventions non clôturées (ex : <code>NON CLOS 0312.xlsx</code>) dans
                  le scanner ci-dessus. Le stock, les tranches d&apos;ancienneté et les dossiers &gt; 30 j sont
                  calculés automatiquement, avec la veille de l&apos;export comme date repère.
                </p>
              </div>
            ) : (
              <>
                <div className={isLoading ? dash.loadingDimmed : undefined}>
                  <StockKpiGrid data={stock} />
                </div>

                {isLoading && (
                  <div className={dash.syncIndicator}>
                    <Loader2 size={14} className={dash.spinner} />
                    <span>CALCUL DU STOCK...</span>
                  </div>
                )}

                <StockAging3D data={stock} onSelectTranche={handleSelectTranche} />

                <StockReportSection
                  data={stock}
                  isLoading={isLoading}
                  focus={focus}
                  onSituationSaved={handleSituationSaved}
                />
              </>
            )}
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
