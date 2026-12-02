"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowUpDown, Search, Star, Table2 } from "lucide-react";
import { TypeFilter, WeeklyStatDto } from "@/types/coprod";
import SlideUp from "../ui/animations/SlideUp";
import CaptureButton from "../ui/capture/CaptureButton";
import { captureFileName } from "../ui/capture/saveImage";
import styles from "./WeeklyStatsTable.module.css";

interface WeeklyStatsTableProps {
  data: WeeklyStatDto[];
  semaineMax: number | null;
  type: TypeFilter;
}

type SortField = "semaine" | "volumeTotal" | "volumeOk" | "taux";

export default function WeeklyStatsTable({
  data,
  semaineMax,
  type,
}: WeeklyStatsTableProps) {
  const [search, setSearch] = useState("");
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [sortField, setSortField] = useState<SortField>("semaine");
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const rateHeader =
    type === "SAV" ? "% SAV" : type === "RACC" ? "% RACC" : "% RÉALISATION";

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(field === "semaine");
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? data.filter(
          (row) =>
            row.label.toLowerCase().includes(q) ||
            String(row.semaine).includes(q)
        )
      : data;

    return [...filtered].sort((a, b) => {
      const diff = a[sortField] - b[sortField];
      return sortAsc ? diff : -diff;
    });
  }, [data, search, sortField, sortAsc]);

  const getRateClass = (taux: number) => {
    if (taux >= 75) return styles.badgeHigh;
    if (taux >= 65) return styles.badgeMedium;
    return styles.badgeLow;
  };

  return (
    <SlideUp ref={cardRef} delay={0.2} className={styles.card}>
      <div className={styles.header}>
        <div className={styles.titleBlock}>
          <div className={styles.iconBox}>
            <Table2 size={17} />
          </div>
          <div>
            <span className={styles.kicker}>DATA MATRIX · ARCHIVE HEBDO</span>
            <h2 className={styles.title}>Détail Chiffré par Semaine</h2>
          </div>
        </div>

        <div className={styles.controls}>
          <div className={styles.searchWrap} data-capture-ignore>
            <Search size={14} className={styles.searchIcon} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer (ex: S20)..."
              className={styles.searchInput}
              aria-label="Filtrer par semaine"
            />
          </div>
          <span className={styles.countBadge}>
            {filteredAndSorted.length} SEM.
          </span>
          <CaptureButton
            targetRef={cardRef}
            fileName={captureFileName("DETAIL-HEBDO", type)}
            label="Capture"
          />
        </div>
      </div>

      {filteredAndSorted.length === 0 ? (
        <div className={styles.empty}>Aucune semaine trouvée pour ce filtre.</div>
      ) : (
        <div className={styles.tableScroll} data-capture-expand>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => handleSort("semaine")}
                  >
                    <span>Semaine</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className={styles.numCol}>
                  <button
                    type="button"
                    className={`${styles.sortBtn} ${styles.sortRight}`}
                    onClick={() => handleSort("volumeTotal")}
                  >
                    <span>Volume Total</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className={styles.numCol}>
                  <button
                    type="button"
                    className={`${styles.sortBtn} ${styles.sortRight}`}
                    onClick={() => handleSort("volumeOk")}
                  >
                    <span>Volume OK</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className={styles.numCol}>Échecs / Non-clos</th>
                <th className={styles.rateCol}>
                  <button
                    type="button"
                    className={`${styles.sortBtn} ${styles.sortCenter}`}
                    onClick={() => handleSort("taux")}
                  >
                    <span>{rateHeader}</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th>Jauge Telemetry</th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSorted.map((row) => {
                const isPeak =
                  semaineMax !== null && row.semaine === semaineMax;
                const echecs = Math.max(0, row.volumeTotal - row.volumeOk);

                return (
                  <tr
                    key={row.semaine}
                    className={isPeak ? styles.peakRow : undefined}
                  >
                    <td>
                      <div className={styles.weekCell}>
                        <span className={styles.weekLabel}>{row.label}</span>
                        {isPeak && (
                          <span className={styles.peakTag}>
                            <Star size={11} />
                            PIC MAX
                          </span>
                        )}
                      </div>
                    </td>
                    <td className={`${styles.numCol} ${styles.boldCell}`}>
                      {row.volumeTotal.toLocaleString("fr-FR")}
                    </td>
                    <td className={`${styles.numCol} ${styles.okCell}`}>
                      {row.volumeOk.toLocaleString("fr-FR")}
                    </td>
                    <td className={`${styles.numCol} ${styles.failCell}`}>
                      {echecs.toLocaleString("fr-FR")}
                    </td>
                    <td className={styles.rateCol}>
                      <span
                        className={`${styles.rateBadge} ${getRateClass(
                          row.taux
                        )}`}
                      >
                        {row.taux.toFixed(1).replace(".", ",")} %
                      </span>
                    </td>
                    <td className={styles.progressCell}>
                      <div className={styles.progressTrack}>
                        <div
                          className={styles.progressFill}
                          style={{
                            width: `${Math.min(100, Math.max(0, row.taux))}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SlideUp>
  );
}