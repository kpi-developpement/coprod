"use client";

import styles from "./DashboardBackground.module.css";

/**
 * Fond du cockpit : UNE seule couche fixe et statique (dégradés empilés).
 * Avant : 6 calques plein écran dont 2 halos animés + un mask-image,
 * ce qui forçait le navigateur à recomposer toute la page à chaque frame.
 */
export default function DashboardBackground() {
  return <div className={styles.stage} aria-hidden="true" />;
}
