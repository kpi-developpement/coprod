"use client";

import styles from "./DashboardBackground.module.css";

export default function DashboardBackground() {
  return (
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.ceramicBase} />
      <div className={styles.dotMatrix} />
      <div className={styles.archLines} />
      <div className={styles.auroraCrimson} />
      <div className={styles.auroraPearl} />
      <div className={styles.vignette} />
    </div>
  );
}