"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import {
  Activity,
  ChevronDown,
  Layers,
  LucideIcon,
  MapPin,
  ShieldAlert,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import { RegionFilter, TypeFilter } from "@/types/coprod";
import styles from "./RocketDock.module.css";

export interface RocketRegionOption<R extends string> {
  value: R;
  code: string;
  label: string;
}

interface RocketDockProps<R extends string> {
  visible: boolean;
  region: R;
  type: TypeFilter;
  periodLabel?: string;
  onRegionChange: (region: R) => void;
  onTypeChange: (type: TypeFilter) => void;
  /** Territoires proposés (par défaut Réunion / Mayotte) */
  regions?: ReadonlyArray<RocketRegionOption<R>>;
  /** Raccourci du panneau vers une section de la page */
  anchor?: { id: string; label: string; icon?: LucideIcon };
  /** Flux indisponible pour un territoire (par défaut : pas de SAV à Mayotte) */
  isTypeDisabled?: (region: R, type: TypeFilter) => boolean;
}

const DEFAULT_ANCHOR = { id: "analyse-echecs", label: "Analyse des échecs", icon: ShieldAlert };
const defaultTypeDisabled = (region: string, type: TypeFilter) => region === "MAYOTTE" && type === "SAV";

const REGIONS: ReadonlyArray<RocketRegionOption<RegionFilter>> = [
  { value: "REUNION", code: "974", label: "La Réunion" },
  { value: "MAYOTTE", code: "976", label: "Mayotte" },
];

const TYPES: Array<{ value: TypeFilter; label: string; icon: typeof Activity }> = [
  { value: "RACC", label: "RACC", icon: Activity },
  { value: "SAV", label: "SAV", icon: Wrench },
  { value: "ALL", label: "Tout", icon: Layers },
];

/** Décalage total (px) entre le haut et le bas de la course de la fusée. */
const RAIL_TOP = 108;
const RAIL_BOTTOM = 24;
const CRAFT_HEIGHT = 96;

/**
 * Fusée « retour au cockpit » :
 *  - descend le long d'un rail à droite au fil du scroll (MotionValues, 0 re-render)
 *  - sa flamme grandit quand on remonte, se réduit quand on descend
 *  - clic = décollage : petite secousse puis remontée en haut de page
 *  - la pastille « 974 · RACC » ouvre les filtres rapides
 */
export default function RocketDock<R extends string = RegionFilter>({
  visible,
  region,
  type,
  periodLabel,
  onRegionChange,
  onTypeChange,
  regions = REGIONS as unknown as ReadonlyArray<RocketRegionOption<R>>,
  anchor = DEFAULT_ANCHOR,
  isTypeDisabled = defaultTypeDisabled,
}: RocketDockProps<R>) {
  const [open, setOpen] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [panelUp, setPanelUp] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const chipRef = useRef<HTMLButtonElement | null>(null);
  const rocketControls = useAnimationControls();

  const { scrollY, scrollYProgress } = useScroll();
  const velocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(velocity, { stiffness: 300, damping: 40, mass: 0.5 });
  const railY = useTransform(
    scrollYProgress,
    (p) => `calc(${p.toFixed(4)} * (100vh - ${RAIL_TOP + RAIL_BOTTOM + CRAFT_HEIGHT}px))`
  );
  // Remonter (vitesse négative) = poussée : la flamme s'allonge
  const flameScale = useTransform(smoothVelocity, (v) => 0.85 + Math.min(Math.max(-v, 0) / 700, 1.9));
  const tilt = useTransform(smoothVelocity, [-2500, 0, 2500], [-2.5, 0, 2.5], { clamp: true });

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) chipRef.current?.focus();
  }, []);

  // Fermeture : clic extérieur / Échap
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !chipRef.current?.contains(target)) close(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    const first = panelRef.current?.querySelector<HTMLButtonElement>("button[aria-checked='true']");
    first?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const launch = async () => {
    if (launching) return;
    setLaunching(true);
    setOpen(false);
    await rocketControls.start({
      x: [0, -1.5, 1.5, -1.5, 1.5, -1, 0],
      transition: { duration: 0.32, ease: "easeInOut" },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => setLaunching(false), 1200);
  };

  const scrollToAnalysis = () => {
    close(false);
    document.getElementById(anchor.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const regionCode = regions.find((r) => r.value === region)?.code ?? "";
  const AnchorIcon = anchor.icon ?? ShieldAlert;
  const typeLabel = TYPES.find((t) => t.value === type)?.label ?? "";

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="rocket-dock"
          className={`${styles.dock} ${open ? styles.dockOpen : ""}`}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -60, transition: { duration: 0.35, ease: [0.4, 0, 1, 1] } }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
        >
          <span className={styles.rail} aria-hidden="true">
            <motion.span className={styles.railFill} style={{ scaleY: scrollYProgress }} />
          </span>

          <motion.div className={styles.craft} style={{ y: railY }}>
            {/* Pastille filtres + panneau */}
            <div className={styles.chipWrap}>
              <motion.button
                ref={chipRef}
                type="button"
                className={open ? styles.chipOpen : styles.chip}
                aria-expanded={open}
                aria-haspopup="dialog"
                onClick={() => {
                  // Près du bas de l'écran, le panneau s'ouvre vers le haut
                  const rect = chipRef.current?.getBoundingClientRect();
                  setPanelUp(rect ? rect.bottom + 300 > window.innerHeight : false);
                  setOpen((v) => !v);
                }}
                whileTap={{ scale: 0.95 }}
                title="Filtres rapides"
              >
                <span className={styles.chipIcon}>
                  <SlidersHorizontal size={13} />
                </span>
                <span className={styles.chipText}>
                  {regionCode} · {typeLabel}
                </span>
                <motion.span animate={{ rotate: open ? 180 : 0 }} className={styles.chipChevron}>
                  <ChevronDown size={13} />
                </motion.span>
              </motion.button>

              <AnimatePresence>
                {open && (
                  <motion.div
                    ref={panelRef}
                    role="dialog"
                    aria-label="Filtres rapides"
                    className={`${styles.panel} ${panelUp ? styles.panelUp : ""}`}
                    initial={{ opacity: 0, scale: 0.92, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    transition={{ type: "spring", stiffness: 460, damping: 32 }}
                  >
                    <span className={styles.panelLabel}>Territoire</span>
                    <div className={styles.seg} role="radiogroup" aria-label="Territoire">
                      {regions.map((r) => {
                        const active = region === r.value;
                        return (
                          <motion.button
                            key={r.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={active ? styles.segActive : styles.segBtn}
                            onClick={() => onRegionChange(r.value)}
                            whileTap={{ scale: 0.94 }}
                          >
                            {active && (
                              <motion.span layoutId="rocketRegionPill" className={styles.segPill} />
                            )}
                            <span className={styles.segText}>
                              <MapPin size={13} /> {r.label} <em>{r.code}</em>
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>

                    <span className={styles.panelLabel}>Flux</span>
                    <div className={styles.seg} role="radiogroup" aria-label="Flux opérationnel">
                      {TYPES.map((t) => {
                        const active = type === t.value;
                        const disabled = isTypeDisabled(region, t.value);
                        const Icon = t.icon;
                        return (
                          <motion.button
                            key={t.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={disabled}
                            className={active ? styles.segActive : styles.segBtn}
                            onClick={() => onTypeChange(t.value)}
                            whileTap={disabled ? undefined : { scale: 0.94 }}
                          >
                            {active && <motion.span layoutId="rocketTypePill" className={styles.segPill} />}
                            <span className={styles.segText}>
                              <Icon size={13} /> {t.label}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>

                    <button type="button" className={styles.panelLink} onClick={scrollToAnalysis}>
                      <AnchorIcon size={14} />
                      <span>{anchor.label}</span>
                      {periodLabel && <em>{periodLabel}</em>}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Fusée */}
            <motion.button
              type="button"
              className={styles.rocketBtn}
              onClick={() => void launch()}
              aria-label="Décoller : remonter en haut du cockpit"
              title="Décoller vers le haut"
              style={{ rotate: tilt }}
              animate={rocketControls}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.94 }}
            >
              <svg className={styles.rocketSvg} viewBox="0 0 28 64" aria-hidden="true">
                <defs>
                  <linearGradient id="rk-body" x1="0" x2="1">
                    <stop offset="0" stopColor="#ffffff" />
                    <stop offset="0.55" stopColor="#f1f5f9" />
                    <stop offset="1" stopColor="#cbd5e1" />
                  </linearGradient>
                  <linearGradient id="rk-red" x1="0" x2="1">
                    <stop offset="0" stopColor="#fb7185" />
                    <stop offset="0.5" stopColor="#e11d48" />
                    <stop offset="1" stopColor="#9f1239" />
                  </linearGradient>
                  <radialGradient id="rk-glass" cx="0.35" cy="0.35" r="0.8">
                    <stop offset="0" stopColor="#bfdbfe" />
                    <stop offset="0.45" stopColor="#1e3a8a" />
                    <stop offset="1" stopColor="#0b1020" />
                  </radialGradient>
                </defs>
                {/* Ailerons */}
                <path d="M6 42 L1 56 Q1 59.5 4 58.5 L7.5 54 Z" fill="url(#rk-red)" />
                <path d="M22 42 L27 56 Q27 59.5 24 58.5 L20.5 54 Z" fill="url(#rk-red)" />
                {/* Fuselage */}
                <path
                  d="M14 1 C20.5 8 22.5 19 22.5 30 L22.5 52 Q22.5 56 19 56 L9 56 Q5.5 56 5.5 52 L5.5 30 C5.5 19 7.5 8 14 1 Z"
                  fill="url(#rk-body)"
                  stroke="#e2e8f0"
                  strokeWidth="0.6"
                />
                {/* Coiffe */}
                <path d="M14 1 C18.6 6 20.8 11.5 21.7 17 L6.3 17 C7.2 11.5 9.4 6 14 1 Z" fill="url(#rk-red)" />
                {/* Bande */}
                <rect x="5.5" y="45.5" width="17" height="2.6" fill="#e11d48" />
                {/* Hublot */}
                <circle cx="14" cy="28" r="5.3" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.6" />
                <circle cx="14" cy="28" r="3.9" fill="url(#rk-glass)" />
                <ellipse cx="12.6" cy="26.6" rx="1.3" ry="0.9" fill="#ffffff" opacity="0.85" />
                {/* Aileron central + tuyère */}
                <path d="M13 48 L15 48 L15.5 59 L12.5 59 Z" fill="#9f1239" />
                <path d="M9.5 56 L18.5 56 L17 60 L11 60 Z" fill="#334155" />
                {/* Reflet */}
                <path
                  d="M8.4 22 C8.6 16 9.8 11 11.6 7.6"
                  stroke="#ffffff"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.9"
                />
              </svg>

              {/* Flamme : longueur pilotée par la vitesse, scintillement en CSS */}
              <motion.span
                className={`${styles.flame} ${launching ? styles.flameLaunch : ""}`}
                style={{ scaleY: flameScale }}
                aria-hidden="true"
              >
                <span className={styles.flameHover}>
                  <span className={styles.flameCore} />
                </span>
              </motion.span>
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
