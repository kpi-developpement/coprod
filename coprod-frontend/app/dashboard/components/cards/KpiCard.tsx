"use client";

import { ReactNode } from "react";
import { motion } from "framer-motion";
import AnimatedCounter from "../ui/animations/AnimatedCounter";
import styles from "./KpiCard.module.css";

export type KpiAccent = "crimson" | "emerald" | "amber" | "cobalt" | "violet";

interface KpiCardProps {
  title: string;
  value: number;
  decimals?: number;
  suffix?: string;
  subtitle: string;
  accent: KpiAccent;
  icon: ReactNode;
  delay?: number;
}

export default function KpiCard({
  title,
  value,
  decimals = 0,
  suffix = "",
  subtitle,
  accent,
  icon,
  delay = 0,
}: KpiCardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`${styles.card} ${styles[`accent_${accent}`]}`}
    >
      {/* Liquid Color Flood on Hover */}
      <div className={styles.liquidFlood} aria-hidden="true" />

      {/* Reflet céramique subtil */}
      <span className={styles.specularSheen} aria-hidden="true" />

      {/* Left Telemetry Accent Spine */}
      <span className={styles.accentSpine} aria-hidden="true" />

      <div className={styles.inner}>
        <div className={styles.header}>
          <h3 className={styles.title}>{title}</h3>
          <div className={styles.iconPod}>{icon}</div>
        </div>

        <div className={styles.metricBlock}>
          <div className={styles.value}>
            <AnimatedCounter
              value={value}
              decimals={decimals}
              suffix={suffix}
              durationMs={750}
            />
          </div>
        </div>

        <div className={styles.footer}>
          <span className={styles.pulseDot} />
          <span className={styles.subtitle}>{subtitle}</span>
        </div>
      </div>
    </motion.article>
  );
}