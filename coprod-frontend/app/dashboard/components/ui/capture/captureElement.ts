import { toBlob } from "html-to-image";

/**
 * Capture PNG haute définition d'un bloc du dashboard.
 *
 * On capture un CLONE posé hors écran (pas de saut visuel sur la page) :
 *  - [data-capture-ignore]  : retiré de l'image (boutons, filtres, champs de recherche…)
 *  - [data-capture-expand]  : hauteur/scroll libérés pour capturer tout le tableau
 *  - [data-reveal]          : animations d'apparition forcées à l'état final
 *  - prepareClone            : retouche du clone avant rendu (ex : canvas WebGL -> image)
 */
export interface CaptureOptions {
  prepareClone?: (clone: HTMLElement) => void;
}

export async function captureElement(node: HTMLElement, options: CaptureOptions = {}): Promise<Blob> {
  const width = node.getBoundingClientRect().width;

  const host = document.createElement("div");
  host.setAttribute("data-capture-host", "");
  Object.assign(host.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width: `${Math.ceil(width)}px`,
    pointerEvents: "none",
  });

  const clone = node.cloneNode(true) as HTMLElement;
  clone.style.margin = "0";
  clone.style.transform = "none";
  clone.style.opacity = "1";
  clone.querySelectorAll("[data-capture-ignore]").forEach((el) => el.remove());
  clone.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
    el.style.opacity = "1";
    el.style.transform = "none";
  });

  options.prepareClone?.(clone);

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    await document.fonts.ready;
    const blob = await toBlob(clone, {
      pixelRatio: 2,
      backgroundColor: "#f8f9fc",
      cacheBust: true,
      style: { borderRadius: "0" },
    });
    if (!blob) throw new Error("La capture a échoué.");
    return blob;
  } finally {
    host.remove();
  }
}

/** Petit « flash » d'appareil photo sur le bloc capturé (opacity uniquement). */
export function flashElement(node: HTMLElement) {
  const rect = node.getBoundingClientRect();
  const flash = document.createElement("div");
  Object.assign(flash.style, {
    position: "fixed",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    borderRadius: "22px",
    background: "#ffffff",
    opacity: "0.85",
    pointerEvents: "none",
    zIndex: "60",
    transition: "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1)",
  });
  document.body.appendChild(flash);
  requestAnimationFrame(() => {
    flash.style.opacity = "0";
  });
  setTimeout(() => flash.remove(), 480);
}
