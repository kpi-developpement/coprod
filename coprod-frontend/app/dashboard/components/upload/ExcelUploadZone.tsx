"use client";

import { useRef, useState, DragEvent, ChangeEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  ScanLine,
  UploadCloud,
  Zap,
} from "lucide-react";
import { uploadExcelFile } from "@/services/api";
import { ImportKind, ImportResponseDto } from "@/types/coprod";
import styles from "./ExcelUploadZone.module.css";

interface ExcelUploadZoneProps {
  onUploadSuccess: (result: ImportResponseDto) => void;
  /** Nature du fichier attendu (export d'activité ou export « Non clos ») */
  kind?: ImportKind;
}

const COPY: Record<ImportKind, { heading: string; busy: string; hint: string }> = {
  ACTIVITE: {
    heading: "Déposez votre matrice Excel COPROD (.xlsx) dans le scanner",
    busy: "Normalisation automatique des colonnes et calcul des KPIs Réunion & Mayotte.",
    hint: "Détection intelligente des colonnes : Région, Type (RACC / SAV), Statut, semaine.",
  },
  STOCK_NON_CLOS: {
    heading: "Déposez l'export « Non clos » (.xlsx) dans le scanner",
    busy: "Calcul du stock, des tranches d'ancienneté et des dossiers à suivre.",
    hint: "Colonnes lues : Type, Date de rdv, Région, Num Inter, Statut, Société. Date repère = veille de l'export.",
  },
};

export default function ExcelUploadZone({
  onUploadSuccess,
  kind = "ACTIVITE",
}: ExcelUploadZoneProps) {
  const copy = COPY[kind];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ImportResponseDto | null>(null);

  const processFile = async (file: File) => {
    setError(null);
    setLastResult(null);

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError(
        "Format non reconnu. Veuillez injecter un fichier Excel (.xlsx)."
      );
      return;
    }

    setIsUploading(true);
    try {
      const response = await uploadExcelFile(file, kind);
      setLastResult(response);
      onUploadSuccess(response);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Échec de l'injection du flux Excel.";
      setError(message);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      void processFile(droppedFile);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      void processFile(selectedFile);
    }
  };

  const rowsPerSecond =
    lastResult && lastResult.processingTimeMs > 0
      ? Math.round(
          (lastResult.totalRowsInserted / lastResult.processingTimeMs) * 1000
        ).toLocaleString("fr-FR")
      : null;

  return (
    <section className={styles.container}>
      <div
        className={`${styles.dropzone} ${
          isDragging ? styles.dropzoneDragging : ""
        } ${isUploading ? styles.dropzoneScanning : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !isUploading) {
            fileInputRef.current?.click();
          }
        }}
      >
        {/* Laser Optical Sweep */}
        <div
          className={`${styles.laserBeam} ${
            isDragging || isUploading ? styles.laserBeamActive : ""
          }`}
          aria-hidden="true"
        />

        {/* HUD Corner Brackets */}
        <span className={`${styles.hudCorner} ${styles.tl}`} />
        <span className={`${styles.hudCorner} ${styles.tr}`} />
        <span className={`${styles.hudCorner} ${styles.bl}`} />
        <span className={`${styles.hudCorner} ${styles.br}`} />

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx"
          className={styles.hiddenInput}
          onChange={handleFileChange}
          disabled={isUploading}
        />

        <div className={styles.iconOrb}>
          <div className={styles.orbRing} />
          {isUploading ? (
            <Loader2 size={28} className={styles.spinner} />
          ) : isDragging ? (
            <ScanLine size={28} />
          ) : (
            <UploadCloud size={28} />
          )}
        </div>

        <div className={styles.textBlock}>
          <div className={styles.badgeRow}>
            <span className={styles.scannerTag}>
              OPTICAL STREAMING INGESTOR · FASTEXCEL + JDBC BATCH
            </span>
          </div>
          <h2 className={styles.heading}>
            {isUploading
              ? "Injection haute fréquence et agrégation SQL en cours..."
              : copy.heading}
          </h2>
          <p className={styles.description}>
            {isUploading
              ? copy.busy
              : copy.hint}
          </p>
        </div>

        {!isUploading && (
          <div className={styles.ctaPill}>
            <FileSpreadsheet size={16} />
            <span>Charger un fichier .xlsx</span>
          </div>
        )}
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={styles.alertError}
            role="alert"
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </motion.div>
        )}

        {lastResult && !error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={styles.alertSuccess}
          >
            <div className={styles.successLeft}>
              <CheckCircle2 size={18} />
              <span>
                <strong>{lastResult.fileName}</strong> —{" "}
                {lastResult.totalRowsInserted.toLocaleString("fr-FR")} lignes
                injectées
              </span>
            </div>

            <div className={styles.telemetryPills}>
              {rowsPerSecond && (
                <span className={styles.throughputBadge}>
                  {rowsPerSecond} lignes/s
                </span>
              )}
              <span className={styles.speedBadge}>
                <Zap size={13} />
                {lastResult.processingTimeMs} ms
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}