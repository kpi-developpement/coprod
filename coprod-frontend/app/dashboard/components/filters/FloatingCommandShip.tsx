"use client";

import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import { ArrowUp, Rocket } from "lucide-react";
import { RegionFilter, TypeFilter } from "@/types/coprod";
import styles from "./FloatingCommandShip.module.css";

interface FloatingCommandShipProps {
  visible: boolean;
  region: RegionFilter;
  type: TypeFilter;
  periodLabel?: string;
  onRegionChange: (region: RegionFilter) => void;
  onTypeChange: (type: TypeFilter) => void;
}

const REGIONS: Array<{ value: RegionFilter; code: string; label: string }> = [
  { value: "REUNION", code: "974", label: "La Réunion" },
  { value: "MAYOTTE", code: "976", label: "Mayotte" },
];

const TYPES: Array<{ value: TypeFilter; label: string }> = [
  { value: "RACC", label: "RACC" },
  { value: "SAV", label: "SAV" },
  { value: "ALL", label: "TOUT" },
];

/**
 * Version « vaisseau » compacte des filtres Territoire / Flux.
 * Apparaît quand la barre de filtres sort de l'écran et descend avec le scroll :
 * elle s'incline selon la vitesse de défilement et ses réacteurs s'allongent.
 * Tout passe par des MotionValues (aucun re-render React pendant le scroll).
 */
export default function FloatingCommandShip({
  visible,
  region,
  type,
  periodLabel,
  onRegionChange,
  onTypeChange,
}: FloatingCommandShipProps) {
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(velocity, { stiffness: 260, damping: 38, mass: 0.6 });
  const tilt = useTransform(smoothVelocity, [-3000, 0, 3000], [-4.5, 0, 4.5], { clamp: true });
  const plume = useTransform(smoothVelocity, (v) => 1 + Math.min(Math.abs(v) / 1600, 1.1));
  const glow = useTransform(smoothVelocity, (v) => 0.55 + Math.min(Math.abs(v) / 2600, 0.45));

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="command-ship"
          className={styles.anchor}
          initial={{ y: -150, opacity: 0, scale: 0.55, rotate: -9 }}
          animate={{ y: 0, opacity: 1, scale: 1, rotate: 0 }}
          exit={{ y: -150, opacity: 0, scale: 0.55, rotate: 7 }}
          transition={{ type: "spring", stiffness: 240, damping: 21, mass: 0.9 }}
        >
          <motion.nav className={styles.ship} style={{ rotate: tilt }} aria-label="Filtres rapides">
            {/* Réacteurs (arrière, à gauche) */}
            <span className={styles.engines} aria-hidden="true">
              <motion.span className={styles.plume} style={{ scaleX: plume, opacity: glow }} />
              <span className={styles.flame} />
              <span className={`${styles.flame} ${styles.flameLow}`} />
            </span>
            <span className={styles.finTop} aria-hidden="true" />
            <span className={styles.finBottom} aria-hidden="true" />

            <div className={styles.hull}>
              <span className={styles.cockpit} aria-hidden="true">
                <Rocket size={15} />
              </span>

              <div className={styles.segment} role="radiogroup" aria-label="Territoire">
                {REGIONS.map((r) => {
                  const active = region === r.value;
                  return (
                    <motion.button
                      key={r.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={r.label}
                      title={r.label}
                      whileTap={{ scale: 0.92 }}
                      className={active ? styles.btnActive : styles.btn}
                      onClick={() => onRegionChange(r.value)}
                    >
                      {active && (
                        <motion.span
                          layoutId="shipRegionPill"
                          className={styles.pill}
                          transition={{ type: "spring", stiffness: 480, damping: 34 }}
                        />
                      )}
                      <span className={styles.btnText}>{r.code}</span>
                    </motion.button>
                  );
                })}
              </div>

              <span className={styles.divider} aria-hidden="true" />

              <div className={styles.segment} role="radiogroup" aria-label="Flux opérationnel">
                {TYPES.map((t) => {
                  const active = type === t.value;
                  const disabled = region === "MAYOTTE" && t.value === "SAV";
                  return (
                    <motion.button
                      key={t.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={disabled}
                      whileTap={disabled ? undefined : { scale: 0.92 }}
                      className={active ? styles.btnActive : styles.btn}
                      onClick={() => onTypeChange(t.value)}
                    >
                      {active && (
                        <motion.span
                          layoutId="shipTypePill"
                          className={styles.pill}
                          transition={{ type: "spring", stiffness: 480, damping: 34 }}
                        />
                      )}
                      <span className={styles.btnText}>{t.label}</span>
                    </motion.button>
                  );
                })}
              </div>

              {periodLabel && (
                <span className={styles.period} title="Période de l'analyse des échecs">
                  {periodLabel}
                </span>
              )}

              <motion.button
                type="button"
                className={styles.topBtn}
                aria-label="Remonter en haut du cockpit"
                title="Remonter"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              >
                <ArrowUp size={15} />
              </motion.button>
            </div>
          </motion.nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
