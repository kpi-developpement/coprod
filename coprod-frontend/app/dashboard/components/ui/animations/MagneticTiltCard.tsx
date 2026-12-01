"use client";

import { MouseEvent, ReactNode, useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import styles from "./MagneticTiltCard.module.css";

interface MagneticTiltCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  delay?: number;
  spotlightColor?: string;
}

export default function MagneticTiltCard({
  children,
  className = "",
  maxTilt = 7,
  delay = 0,
  spotlightColor = "rgba(225, 29, 72, 0.14)",
}: MagneticTiltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const springConfig = { stiffness: 260, damping: 22, mass: 0.6 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const rotateX = useTransform(smoothY, [0, 1], [maxTilt, -maxTilt]);
  const rotateY = useTransform(smoothX, [0, 1], [-maxTilt, maxTilt]);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    mouseX.set(relX);
    mouseY.set(relY);

    el.style.setProperty("--spot-x", `${(relX * 100).toFixed(2)}%`);
    el.style.setProperty("--spot-y", `${(relY * 100).toFixed(2)}%`);
    el.style.setProperty("--spot-color", spotlightColor);
  };

  const handleMouseLeave = () => {
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  return (
    <motion.div
      ref={cardRef}
      className={`${styles.tiltContainer} ${className}`}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 900,
      }}
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div className={styles.spotlightOverlay} aria-hidden="true" />
      <span className={`${styles.corner} ${styles.topLeft}`} aria-hidden="true" />
      <span className={`${styles.corner} ${styles.topRight}`} aria-hidden="true" />
      <span className={`${styles.corner} ${styles.bottomLeft}`} aria-hidden="true" />
      <span className={`${styles.corner} ${styles.bottomRight}`} aria-hidden="true" />
      <div className={styles.inner}>{children}</div>
    </motion.div>
  );
}