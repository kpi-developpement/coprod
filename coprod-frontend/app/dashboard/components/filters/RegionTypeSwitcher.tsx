"use client";

import { ReactNode } from "react";
import { motion } from "framer-motion";
import { Activity, Compass, Layers, MapPin, Wrench } from "lucide-react";
import { RegionFilter, TypeFilter } from "@/types/coprod";
import styles from "./RegionTypeSwitcher.module.css";

export interface SwitcherRegionOption<R extends string> {
  value: R;
  label: string;
  code: string;
  variant: "crimson" | "amber" | "obsidian";
}

interface RegionTypeSwitcherProps<R extends string> {
  region: R;
  type: TypeFilter;
  onRegionChange: (region: R) => void;
  onTypeChange: (type: TypeFilter) => void;
  /** Territoires proposés (par défaut Réunion / Mayotte) */
  regions?: ReadonlyArray<SwitcherRegionOption<R>>;
  /** Groupes de filtres supplémentaires (société, date…) */
  children?: ReactNode;
}

const REGIONS: ReadonlyArray<SwitcherRegionOption<RegionFilter>> = [
  { value: "REUNION", label: "LA RÉUNION", code: "974", variant: "crimson" },
  { value: "MAYOTTE", label: "MAYOTTE", code: "976", variant: "amber" },
];

const TYPES: Array<{
  value: TypeFilter;
  label: string;
  variant: "crimson" | "emerald" | "obsidian";
  icon: typeof Activity;
}> = [
  { value: "RACC", label: "RACC", variant: "crimson", icon: Activity },
  { value: "SAV", label: "SAV", variant: "emerald", icon: Wrench },
  { value: "ALL", label: "TOUT", variant: "obsidian", icon: Layers },
];

/** Groupe libellé + contrôle, au style de la barre */
export function SwitcherGroup({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.group}>
      <span className={styles.groupLabel}>
        <span className={styles.labelIcon}>{icon}</span>
        <span>{label}</span>
      </span>
      {children}
    </div>
  );
}

export default function RegionTypeSwitcher<R extends string = RegionFilter>({
  region,
  type,
  onRegionChange,
  onTypeChange,
  regions = REGIONS as unknown as ReadonlyArray<SwitcherRegionOption<R>>,
  children,
}: RegionTypeSwitcherProps<R>) {
  return (
    <div className={styles.bar}>
      <div className={styles.group}>
        <span className={styles.groupLabel}>
          <Compass size={13} className={styles.labelIcon} />
          <span>TERRITOIRE</span>
        </span>

        <div className={styles.segmented}>
          {regions.map((item) => {
            const active = region === item.value;
            return (
              <button
                key={item.value}
                type="button"
                className={`${styles.morphBtn} ${
                  active ? styles.morphBtnActive : ""
                }`}
                onClick={() => onRegionChange(item.value)}
              >
                {active && (
                  <motion.span
                    layoutId="regionSpringPill2080"
                    className={`${styles.activeBg} ${
                      styles[`bg_${item.variant}`]
                    }`}
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                <span className={styles.btnInner}>
                  <MapPin size={14} />
                  <span>{item.label}</span>
                  <span
                    className={`${styles.codeTag} ${
                      active ? styles.codeTagActive : ""
                    }`}
                  >
                    {item.code}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.group}>
        <span className={styles.groupLabel}>
          <Activity size={13} className={styles.labelIcon} />
          <span>FLUX OPÉRATIONNEL</span>
        </span>

        <div className={styles.segmented}>
          {TYPES.map((item) => {
            const active = type === item.value;
            const Icon = item.icon;
            return (
              <button
                key={item.value}
                type="button"
                className={`${styles.morphBtn} ${
                  active ? styles.morphBtnActive : ""
                }`}
                onClick={() => onTypeChange(item.value)}
              >
                {active && (
                  <motion.span
                    layoutId="typeSpringPill2080"
                    className={`${styles.activeBg} ${
                      styles[`bg_${item.variant}`]
                    }`}
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                <span className={styles.btnInner}>
                  <Icon size={14} />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {children}
    </div>
  );
}