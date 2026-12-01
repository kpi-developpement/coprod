"use client";

import {
  CalendarClock,
  FileSpreadsheet,
  Menu,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import styles from "./Navbar.module.css";

interface NavbarProps {
  activeFileName: string | null;
  uploadedAt: string | null;
  isLoading: boolean;
  showUploadZone: boolean;
  onToggleUpload: () => void;
  onRefresh: () => void;
  onToggleMobileSidebar: () => void;
}

export default function Navbar({
  activeFileName,
  uploadedAt,
  isLoading,
  showUploadZone,
  onToggleUpload,
  onRefresh,
  onToggleMobileSidebar,
}: NavbarProps) {
  const formattedDate = uploadedAt
    ? new Date(uploadedAt).toLocaleString("fr-FR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <header className={styles.navOuter}>
      <div className={styles.levitatingIsland}>
        {/* Reflet lumineux sous la barre en lévitation */}
        <span className={styles.underGlow} aria-hidden="true" />

        {/* Left: Menu + Waveform + Title */}
        <div className={styles.left}>
          <button
            type="button"
            className={styles.mobileMenuBtn}
            onClick={onToggleMobileSidebar}
            aria-label="Ouvrir le menu"
          >
            <Menu size={19} />
          </button>

          <div className={styles.waveformBox} aria-hidden="true">
            <span className={styles.bar1} />
            <span className={styles.bar2} />
            <span className={styles.bar3} />
            <span className={styles.bar4} />
          </div>

          <div className={styles.titleBlock}>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>COPROD COMMAND</h1>
              <span className={styles.statusChip}>
                <Sparkles size={11} />
                <span>TELEMETRY 2080</span>
              </span>
            </div>
            <span className={styles.subtitle}>
              Pilotage 3D RACC &amp; SAV — Réunion &amp; Mayotte
            </span>
          </div>
        </div>

        {/* Right: Active Dataset Pill + Morph Actions */}
        <div className={styles.right}>
          {activeFileName ? (
            <div className={styles.fileCapsule} title={activeFileName}>
              <span className={styles.fileDot} />
              <FileSpreadsheet size={15} className={styles.fileIcon} />
              <div className={styles.fileMeta}>
                <span className={styles.fileName}>{activeFileName}</span>
                {formattedDate && (
                  <span className={styles.fileDate}>
                    <CalendarClock size={10} />
                    {formattedDate}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className={styles.standbyCapsule}>
              <span className={styles.standbyDot} />
              <span>AUCUN FLUX ACTIF</span>
            </div>
          )}

          <button
            type="button"
            className={styles.refreshMorphBtn}
            onClick={onRefresh}
            disabled={isLoading}
            title="Synchroniser la télémétrie"
            aria-label="Synchroniser la télémétrie"
          >
            <RefreshCw size={16} className={isLoading ? styles.spin : ""} />
          </button>

          <button
            type="button"
            className={`${styles.injectMorphBtn} ${
              showUploadZone ? styles.injectMorphActive : ""
            }`}
            onClick={onToggleUpload}
          >
            <span className={styles.injectIcon}>
              <Upload size={15} />
            </span>
            <span className={styles.injectLabel}>
              {showUploadZone ? "Fermer Scanner" : "Injecter Excel"}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}