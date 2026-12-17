"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  Database,
  FileSpreadsheet,
  Layers,
  MapPin,
  Pin,
  PinOff,
  Radio,
  Trash2,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import {
  ImportResponseDto,
  RegionFilter,
  StockRegionFilter,
  TypeFilter,
} from "@/types/coprod";
import styles from "./Sidebar.module.css";

interface SidebarProps {
  region: StockRegionFilter;
  type: TypeFilter;
  batches: ImportResponseDto[];
  selectedBatchId: number | null;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectPreset: (region: RegionFilter, type: TypeFilter) => void;
  onSelectBatch: (batchId: number) => void;
  onDeleteBatch: (batchId: number) => void;
}

interface PresetItem {
  id: string;
  label: string;
  sublabel: string;
  tag: string;
  tagVariant: "crimson" | "emerald" | "amber";
  region: RegionFilter;
  type: TypeFilter;
  icon: typeof Activity;
}

const PRESETS: PresetItem[] = [
  {
    id: "REUNION-RACC",
    label: "Réunion · RACC",
    sublabel: "Raccordement FTTH 974",
    tag: "RACC",
    tagVariant: "crimson",
    region: "REUNION",
    type: "RACC",
    icon: Activity,
  },
  {
    id: "REUNION-SAV",
    label: "Réunion · SAV",
    sublabel: "Maintenance réseau 974",
    tag: "SAV",
    tagVariant: "emerald",
    region: "REUNION",
    type: "SAV",
    icon: Wrench,
  },
  {
    id: "MAYOTTE-ALL",
    label: "Mayotte · Global",
    sublabel: "Supervision secteur 976",
    tag: "976",
    tagVariant: "amber",
    region: "MAYOTTE",
    type: "ALL",
    icon: MapPin,
  },
];

export default function Sidebar({
  region,
  type,
  batches,
  selectedBatchId,
  isOpenMobile,
  onCloseMobile,
  onSelectPreset,
  onSelectBatch,
  onDeleteBatch,
}: SidebarProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isExpanded = isHovered || isPinned || isOpenMobile;

  const openOnHover = () => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setIsHovered(true);
  };

  const closeOnLeave = () => {
    if (isPinned) return;
    leaveTimerRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 170);
  };

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) {
        clearTimeout(leaveTimerRef.current);
      }
    };
  }, []);

  const handlePresetClick = (r: RegionFilter, t: TypeFilter) => {
    onSelectPreset(r, t);
    onCloseMobile();
  };

  return (
    <>
      {/* Zone magnétique invisible sur le bord gauche pour réveiller la sidebar */}
      <div
        className={styles.edgeSensor}
        onMouseEnter={openOnHover}
        aria-hidden="true"
      />

      {/* Languette flottante 2080 visible quand la sidebar est repliée */}
      <div
        className={`${styles.floatingBlade} ${
          isExpanded ? styles.floatingBladeHidden : ""
        }`}
        onMouseEnter={openOnHover}
        onClick={openOnHover}
        role="button"
        tabIndex={0}
        aria-label="Ouvrir le panneau latéral"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") openOnHover();
        }}
      >
        <span className={styles.bladeBeacon} />
        <span className={styles.bladeText}>ATS</span>
        <ChevronRight size={14} className={styles.bladeArrow} />
      </div>

      {/* Overlay Mobile uniquement */}
      {isOpenMobile && (
        <div
          className={styles.overlay}
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Dock Flottant en Lévitation */}
      <aside
        className={`${styles.dockWrapper} ${
          isExpanded ? styles.dockWrapperOpen : ""
        }`}
        onMouseEnter={openOnHover}
        onMouseLeave={closeOnLeave}
      >
        <div className={styles.dock}>
          {/* Reflet laser supérieur */}
          <span className={styles.topGlow} aria-hidden="true" />

          {/* Header Brand + Pin + Close */}
          <div className={styles.brandHeader}>
            <div className={styles.brandCore}>
              <div className={styles.emblem}>
                <span className={styles.emblemText}>ATS</span>
                <span className={styles.emblemRing} />
              </div>

              <div className={styles.brandInfo}>
                <div className={styles.brandRow}>
                  <span className={styles.brandName}>COPROD</span>
                  <span className={styles.versionPill}>v80</span>
                </div>
                <span className={styles.brandMeta}>KYNTUS · HOVER DOCK</span>
              </div>
            </div>

            <div className={styles.headerActions}>
              <button
                type="button"
                className={`${styles.pinBtn} ${
                  isPinned ? styles.pinBtnActive : ""
                }`}
                onClick={() => setIsPinned((prev) => !prev)}
                title={
                  isPinned
                    ? "Détacher (mode ouverture au survol)"
                    : "Épingler le panneau"
                }
                aria-label="Épingler la sidebar"
              >
                {isPinned ? <PinOff size={15} /> : <Pin size={15} />}
              </button>

              <button
                type="button"
                className={styles.closeBtn}
                onClick={onCloseMobile}
                aria-label="Fermer le panneau"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Secteurs — Morphing Capsules */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <Layers size={13} className={styles.sectionIcon} />
              <span>SECTEURS ACTIFS</span>
              <span className={styles.sectionLine} />
            </div>

            <nav className={styles.navList}>
              {PRESETS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.region === "MAYOTTE"
                    ? region === "MAYOTTE"
                    : region === item.region && type === item.type;

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`${styles.navMorphBtn} ${
                      isActive ? styles.navMorphActive : ""
                    }`}
                    onClick={() => handlePresetClick(item.region, item.type)}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="dockActiveMorph"
                        className={styles.activeBackdrop}
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 32,
                        }}
                      />
                    )}

                    <div className={styles.navInner}>
                      <div
                        className={`${styles.navIconPod} ${
                          isActive ? styles.navIconPodActive : ""
                        }`}
                      >
                        <Icon size={16} />
                      </div>

                      <div className={styles.navTextCol}>
                        <span className={styles.navTitle}>{item.label}</span>
                        <span className={styles.navSub}>{item.sublabel}</span>
                      </div>

                      <div className={styles.navEnd}>
                        <span
                          className={`${styles.tag} ${
                            styles[`tag_${item.tagVariant}`]
                          }`}
                        >
                          {item.tag}
                        </span>
                        <ArrowUpRight size={14} className={styles.arrowHint} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Flux Injectés */}
          <div className={`${styles.section} ${styles.historySection}`}>
            <div className={styles.sectionHeader}>
              <Database size={13} className={styles.sectionIcon} />
              <span>MÉMOIRE FLUX ({batches.length})</span>
              <span className={styles.sectionLine} />
            </div>

            <div className={styles.batchList}>
              {batches.length === 0 ? (
                <div className={styles.emptyBatches}>
                  En attente d&apos;injection d&apos;une matrice Excel (.xlsx)
                </div>
              ) : (
                batches.map((batch) => {
                  const isSelected = selectedBatchId === batch.batchId;
                  return (
                    <div
                      key={batch.batchId}
                      className={`${styles.batchCard} ${
                        isSelected ? styles.batchCardActive : ""
                      }`}
                    >
                      <button
                        type="button"
                        className={styles.batchSelectBtn}
                        onClick={() => {
                          onSelectBatch(batch.batchId);
                          onCloseMobile();
                        }}
                      >
                        <div className={styles.batchTop}>
                          <span
                            className={`${styles.batchIconWrap} ${
                              isSelected ? styles.batchIconWrapActive : ""
                            }`}
                          >
                            <FileSpreadsheet size={14} />
                          </span>
                          <span
                            className={styles.batchName}
                            title={batch.fileName}
                          >
                            {batch.fileName}
                          </span>
                        </div>

                        <div className={styles.batchMetrics}>
                          <span className={styles.rowsChip}>
                            {batch.totalRowsInserted.toLocaleString("fr-FR")}{" "}
                            lignes
                          </span>
                          <span className={styles.speedChip}>
                            <Zap size={10} />
                            {batch.processingTimeMs} ms
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        className={styles.deleteMorphBtn}
                        onClick={() => onDeleteBatch(batch.batchId)}
                        title="Supprimer ce flux"
                        aria-label={`Supprimer ${batch.fileName}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* System Telemetry Status Pill */}
          <div className={styles.telemetryFooter}>
            <div className={styles.telemetryLeft}>
              <span className={styles.liveOrb} />
              <Radio size={13} className={styles.radioIcon} />
              <span>API · 7269 ONLINE</span>
            </div>
            <span className={styles.fpsBadge}>
              {isPinned ? "PINNED" : "AUTO"}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}