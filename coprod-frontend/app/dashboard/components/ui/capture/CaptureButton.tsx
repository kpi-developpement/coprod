"use client";

import { RefObject, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Check, Copy, Loader2, TriangleAlert } from "lucide-react";
import { CaptureOptions, captureElement, flashElement } from "./captureElement";
import { canCopyImage, saveImageBlob } from "./saveImage";
import styles from "./CaptureButton.module.css";

type Status = "idle" | "busy" | "done" | "copied" | "error";

interface CaptureButtonProps {
  targetRef: RefObject<HTMLElement | null>;
  fileName: string;
  /** "dark" : sur un en-tête crimson · "light" : sur fond blanc */
  tone?: "dark" | "light";
  /** Libellé visible (sinon bouton icône avec info-bulle) */
  label?: string;
  /** Retouche du clone avant capture (ex : remplacer un canvas 3D par son image) */
  prepareClone?: CaptureOptions["prepareClone"];
}

export default function CaptureButton({
  targetRef,
  fileName,
  tone = "light",
  label,
  prepareClone,
}: CaptureButtonProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [copySupported, setCopySupported] = useState(false);

  useEffect(() => {
    // Presse-papiers image : uniquement en contexte sécurisé (https / localhost)
    const id = requestAnimationFrame(() => setCopySupported(canCopyImage()));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (status === "idle" || status === "busy") return;
    const t = setTimeout(() => setStatus("idle"), status === "error" ? 2600 : 1800);
    return () => clearTimeout(t);
  }, [status]);

  const run = async (mode: "save" | "copy") => {
    const node = targetRef.current;
    if (!node || status === "busy") return;
    setStatus("busy");
    try {
      if (mode === "copy") {
        // La promesse est passée directement au presse-papiers (exigé par Safari)
        const blobPromise = captureElement(node, { prepareClone });
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blobPromise })]);
        flashElement(node);
        setStatus("copied");
        return;
      }
      const blob = await captureElement(node, { prepareClone });
      flashElement(node);
      const result = await saveImageBlob(blob, fileName);
      setStatus(result === "cancelled" ? "idle" : "done");
    } catch {
      setStatus("error");
    }
  };

  const icon =
    status === "busy" ? (
      <Loader2 size={14} className={styles.spin} />
    ) : status === "done" || status === "copied" ? (
      <Check size={14} strokeWidth={3} />
    ) : status === "error" ? (
      <TriangleAlert size={14} />
    ) : (
      <Camera size={14} />
    );

  const feedback =
    status === "done" ? "Enregistrée" : status === "copied" ? "Copiée" : status === "error" ? "Échec" : null;

  return (
    <span
      className={`${styles.group} ${tone === "dark" ? styles.dark : styles.light}`}
      data-capture-ignore
    >
      <motion.button
        type="button"
        className={`${styles.btn} ${label ? styles.withLabel : ""} ${
          status === "done" || status === "copied" ? styles.success : ""
        } ${status === "error" ? styles.error : ""}`}
        onClick={() => void run("save")}
        disabled={status === "busy"}
        whileTap={{ scale: 0.9 }}
        title="Capturer en PNG haute définition"
        aria-label={label ? undefined : "Capturer en PNG haute définition"}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={status}
            className={styles.icon}
            initial={{ scale: 0.4, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ type: "spring", stiffness: 520, damping: 26 }}
          >
            {icon}
          </motion.span>
        </AnimatePresence>
        {label && <span>{feedback ?? label}</span>}
      </motion.button>

      {copySupported && (
        <motion.button
          type="button"
          className={styles.btn}
          onClick={() => void run("copy")}
          disabled={status === "busy"}
          whileTap={{ scale: 0.9 }}
          title="Copier l'image (à coller dans Word, Teams, mail…)"
          aria-label="Copier l'image dans le presse-papiers"
        >
          <span className={styles.icon}>
            <Copy size={13} />
          </span>
        </motion.button>
      )}

      <span className="sr-only" role="status" aria-live="polite">
        {feedback ?? ""}
      </span>

      <AnimatePresence>
        {!label && feedback && (
          <motion.span
            className={styles.toast}
            initial={{ opacity: 0, y: 4, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4 }}
            aria-hidden="true"
          >
            {feedback}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
