"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  Box,
  Eye,
  Gauge,
  Hourglass,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Move3d,
  MousePointerClick,
  Orbit,
  Radar,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { StockAnalysisDto, StockTrancheCode, StockTrancheDto } from "@/types/coprod";
import { computeNiceVolumeMax } from "../charts/exportChartSnapshot";
import CaptureButton from "../ui/capture/CaptureButton";
import { captureFileName } from "../ui/capture/saveImage";
import cs from "../charts/WeeklyEvolutionChart.module.css";
import {
  TRANCHE_COLORS,
  activityLabel,
  fmtDate,
  fmtInt,
  fmtPct,
  regionLabel,
  trancheRange,
} from "./stockTheme";
import styles from "./StockAging3D.module.css";

interface StockAging3DProps {
  data: StockAnalysisDto;
  /** Clic sur une colonne > 15 j : ouvrir la liste des dossiers de la tranche */
  onSelectTranche?: (code: StockTrancheCode) => void;
}

type CameraPreset = "ISO" | "FRONT" | "TOP";

const CAMERA_PRESETS: Record<CameraPreset, { theta: number; phi: number; zoom: number; targetY: number }> = {
  ISO: { theta: 0.38, phi: 0.36, zoom: 1, targetY: 2.7 },
  FRONT: { theta: 0, phi: 0.12, zoom: 0.98, targetY: 3.6 },
  TOP: { theta: 0, phi: 1.3, zoom: 1.05, targetY: 0.6 },
};

const MAX_H = 8.4;
const SLOT = 3.1;
const BAR = 1.55;
const MIN_RADIUS = 9;
const MAX_RADIUS = 52;
const OLD_TRANCHES: StockTrancheCode[] = ["GT15", "GT30", "GT60"];

/** Mélange une couleur avec du blanc (SAV = teinte claire de la tranche) */
function tint(hex: string, amount: number) {
  const c = new THREE.Color(hex);
  return c.lerp(new THREE.Color(0xffffff), amount);
}

function createFloorLabels(tranches: StockTrancheDto[]): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const n = Math.max(tranches.length, 1);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    tranches.forEach((t, i) => {
      const x = ((i + 0.5) / n) * canvas.width;
      ctx.fillStyle = TRANCHE_COLORS[t.code];
      ctx.font = '800 92px "JetBrains Mono", monospace';
      ctx.fillText(t.label, x, 90);
      ctx.fillStyle = "#64748b";
      ctx.font = '700 44px "JetBrains Mono", monospace';
      ctx.fillText(trancheRange(t.minJours, t.maxJours), x, 190);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Répartition du stock par ancienneté, en 3D :
 * une colonne par tranche, empilée RACC (teinte pleine) / SAV (teinte claire).
 * Rendu à la demande + résolution adaptative (mêmes optimisations que le graphe Production).
 */
export default function StockAging3D({ data, onSelectTranche }: StockAging3DProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const fpsRef = useRef<HTMLSpanElement | null>(null);
  const zoomLabelRef = useRef<HTMLSpanElement | null>(null);
  const labelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const snapshotRef = useRef<(() => string | null) | null>(null);
  const selectRef = useRef(onSelectTranche);

  const [preset, setPreset] = useState<CameraPreset>("ISO");
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hovered, setHovered] = useState<StockTrancheDto | null>(null);

  const cam = useRef({
    baseRadius: 30,
    theta: CAMERA_PRESETS.ISO.theta,
    phi: CAMERA_PRESETS.ISO.phi,
    radius: 30,
    x: 0,
    y: CAMERA_PRESETS.ISO.targetY,
    autoOrbit: false,
  });

  useEffect(() => {
    selectRef.current = onSelectTranche;
  }, [onSelectTranche]);

  const tranches = data.tranches;
  const hasData = data.totalStock > 0;
  const over15 = tranches.filter((t) => OLD_TRANCHES.includes(t.code)).reduce((s, t) => s + t.total, 0);

  const syncZoom = () => {
    if (!zoomLabelRef.current) return;
    const { baseRadius, radius } = cam.current;
    zoomLabelRef.current.textContent = `${Math.round((baseRadius / Math.max(radius, 1)) * 100)}%`;
  };

  const applyPreset = (p: CameraPreset) => {
    setPreset(p);
    const cfg = CAMERA_PRESETS[p];
    Object.assign(cam.current, {
      theta: cfg.theta,
      phi: cfg.phi,
      radius: THREE.MathUtils.clamp(cam.current.baseRadius * cfg.zoom, MIN_RADIUS, MAX_RADIUS),
      x: 0,
      y: cfg.targetY,
    });
    syncZoom();
  };

  const zoomStep = (delta: number) => {
    cam.current.radius = THREE.MathUtils.clamp(cam.current.radius + delta, MIN_RADIUS, MAX_RADIUS);
    syncZoom();
  };

  const toggleOrbit = () => {
    setAutoOrbit((prev) => {
      cam.current.autoOrbit = !prev;
      return !prev;
    });
  };

  const resetView = () => {
    setAutoOrbit(false);
    cam.current.autoOrbit = false;
    applyPreset("ISO");
  };

  const toggleFullscreen = async () => {
    const el = cardRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) await el.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // plein écran refusé par le navigateur
    }
  };

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Capture : le canvas WebGL est remplacé dans le clone par une image rendue en HD
  const prepareClone = useCallback((clone: HTMLElement) => {
    const url = snapshotRef.current?.();
    const canvas = clone.querySelector("canvas");
    if (!url || !canvas) return;
    const img = document.createElement("img");
    img.src = url;
    img.alt = "";
    Object.assign(img.style, { display: "block", width: "100%", height: "100%" });
    canvas.replaceWith(img);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !hasData) return;

    const w0 = container.clientWidth || 900;
    const h0 = container.clientHeight || 460;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, w0 / h0, 0.1, 220);

    const renderer = new THREE.WebGLRenderer({
      antialias: (window.devicePixelRatio || 1) < 1.5,
      alpha: true,
      stencil: false,
      powerPreference: "high-performance",
    });
    const maxPixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    const minPixelRatio = Math.min(maxPixelRatio, 0.85);
    let pixelRatio = maxPixelRatio;
    let slowChecks = 0;
    let fastChecks = 0;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w0, h0);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(14, 24, 18);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xfb7185, 0.6);
    rim.position.set(-16, 12, -14);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xe0f2fe, 0.4);
    fill.position.set(0, 8, -18);
    scene.add(fill);

    const n = tranches.length;
    const stageW = n * SLOT;
    const niceMax = computeNiceVolumeMax(Math.max(...tranches.map((t) => t.total), 1), 1.2);
    const autoRadius = Math.max(19, (stageW + 4) * 1.04);
    cam.current.baseRadius = autoRadius;
    cam.current.radius = autoRadius * CAMERA_PRESETS.ISO.zoom;
    syncZoom();

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(o: T) => {
      disposables.push(o);
      return o;
    };

    // Plateau + liseré
    const stage = new THREE.Mesh(
      track(new THREE.BoxGeometry(stageW + 3.4, 0.24, 6.2)),
      track(new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 60, specular: 0x3a3a3a }))
    );
    stage.position.set(0, -0.14, 0.4);
    scene.add(stage);
    const edge = new THREE.Mesh(
      track(new THREE.BoxGeometry(stageW + 3.4, 0.05, 0.07)),
      track(new THREE.MeshBasicMaterial({ color: 0xe11d48 }))
    );
    edge.position.set(0, -0.01, 3.52);
    scene.add(edge);

    // Zone « > 15 j » : plaque teintée + séparateur à la frontière 15 / 16 j
    const firstOld = tranches.findIndex((t) => OLD_TRANCHES.includes(t.code));
    const lastOld = tranches.map((t) => OLD_TRANCHES.includes(t.code)).lastIndexOf(true);
    let zoneWorld: THREE.Vector3 | null = null;
    if (firstOld >= 0) {
      const x0 = -stageW / 2 + firstOld * SLOT;
      const x1 = -stageW / 2 + (lastOld + 1) * SLOT;
      const zone = new THREE.Mesh(
        track(new THREE.PlaneGeometry(x1 - x0, 5.6)),
        track(new THREE.MeshBasicMaterial({ color: 0xe11d48, transparent: true, opacity: 0.07, depthWrite: false }))
      );
      zone.rotation.x = -Math.PI / 2;
      zone.position.set((x0 + x1) / 2, 0.005, 0.3);
      scene.add(zone);

      const divider = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.05, MAX_H * 0.8, 0.05)),
        track(new THREE.MeshBasicMaterial({ color: 0xe11d48, transparent: true, opacity: 0.55 }))
      );
      divider.position.set(x0, (MAX_H * 0.8) / 2, -1.9);
      scene.add(divider);
      zoneWorld = new THREE.Vector3(x0 + 0.15, MAX_H * 0.8 + 0.15, -1.9);
    }

    // Grille horizontale
    const gridPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 4; s++) {
      const y = (MAX_H / 4) * s;
      gridPts.push(new THREE.Vector3(-stageW / 2 - 0.6, y, -1.95), new THREE.Vector3(stageW / 2 + 0.6, y, -1.95));
    }
    scene.add(
      new THREE.LineSegments(
        track(new THREE.BufferGeometry().setFromPoints(gridPts)),
        track(new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.7 }))
      )
    );

    // Libellés des tranches au sol
    const floorTex = track(createFloorLabels(tranches));
    const floor = new THREE.Mesh(
      track(new THREE.PlaneGeometry(stageW, stageW / 8)),
      track(new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }))
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.012, 2.55);
    scene.add(floor);

    // Colonnes empilées
    const unit = track(new THREE.BoxGeometry(1, 1, 1));
    unit.translate(0, 0.5, 0);
    const capGeo = track(new THREE.BoxGeometry(BAR * 1.05, 0.06, BAR * 1.05));
    const capMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));

    interface Column {
      x: number;
      segments: Array<{ mesh: THREE.Mesh; base: THREE.Material; hover: THREE.Material; target: number }>;
      cap: THREE.Mesh;
      targetTop: number;
    }
    const columns: Column[] = [];
    const hitboxes: THREE.Mesh[] = [];

    const phong = (color: THREE.Color, emissive: number) =>
      track(
        new THREE.MeshPhongMaterial({
          color,
          emissive: color.clone().multiplyScalar(0.45),
          emissiveIntensity: emissive,
          shininess: 80,
          specular: 0x3a3a3a,
        })
      );

    tranches.forEach((t, i) => {
      const x = -stageW / 2 + (i + 0.5) * SLOT;
      const color = TRANCHE_COLORS[t.code];
      const parts: Array<{ value: number; color: THREE.Color }> = [
        { value: t.racc, color: new THREE.Color(color) },
        { value: t.sav, color: tint(color, 0.5) },
        { value: t.autres, color: new THREE.Color(0x94a3b8) },
      ];
      const segments: Column["segments"] = [];
      let acc = 0;
      parts.forEach((p) => {
        if (p.value <= 0) return;
        const base = phong(p.color, 0.16);
        const hover = phong(p.color.clone().lerp(new THREE.Color(0xffffff), 0.12), 0.5);
        const mesh = new THREE.Mesh(unit, base);
        const h = (p.value / niceMax) * MAX_H;
        mesh.position.set(x, 0, 0);
        mesh.scale.set(BAR, 0.001, BAR);
        mesh.userData.offset = acc;
        scene.add(mesh);
        segments.push({ mesh, base, hover, target: h });
        acc += h;
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(x, 0.03, 0);
      cap.visible = segments.length > 0;
      scene.add(cap);

      const hit = new THREE.Mesh(track(new THREE.BoxGeometry(SLOT * 0.94, MAX_H + 2, 3.4)), hitMat);
      hit.position.set(x, (MAX_H + 2) / 2, 0.2);
      hit.userData.index = i;
      scene.add(hit);
      hitboxes.push(hit);
      columns.push({ x, segments, cap, targetTop: acc });
    });

    // Anneau de survol
    const ring = new THREE.Mesh(
      track(new THREE.RingGeometry(BAR * 0.82, BAR * 0.98, 32)),
      track(new THREE.MeshBasicMaterial({ color: 0xe11d48, transparent: true, opacity: 0.85, side: THREE.DoubleSide }))
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);

    // Interactions
    const canvas = renderer.domElement;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2(-99, -99);
    let drag: "none" | "orbit" | "pan" = "none";
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let needsRaycast = false;
    let hoverIdx = -1;
    let needsRender = true;

    const setHover = (idx: number) => {
      if (idx === hoverIdx) return;
      if (hoverIdx >= 0) columns[hoverIdx]?.segments.forEach((s) => (s.mesh.material = s.base));
      hoverIdx = idx;
      if (idx >= 0) {
        const col = columns[idx];
        col.segments.forEach((s) => (s.mesh.material = s.hover));
        ring.position.set(col.x, 0.03, 0);
        ring.visible = true;
        setHovered(tranches[idx]);
        canvas.style.cursor = OLD_TRANCHES.includes(tranches[idx].code) && tranches[idx].total > 0 ? "pointer" : "grab";
      } else {
        ring.visible = false;
        setHovered(null);
        canvas.style.cursor = "";
      }
      labelRefs.current.forEach((el, i) => el?.classList.toggle(styles.labelActive, i === idx));
      needsRender = true;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cam.current.radius = THREE.MathUtils.clamp(cam.current.radius + e.deltaY * 0.018, MIN_RADIUS, MAX_RADIUS);
      syncZoom();
    };
    const onDown = (e: PointerEvent) => {
      drag = e.button === 2 || e.shiftKey ? "pan" : "orbit";
      downX = lastX = e.clientX;
      downY = lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const onUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      drag = "none";
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      // Clic franc (sans glisser) sur une colonne ancienne -> liste des dossiers
      if (moved < 5 && hoverIdx >= 0) {
        const t = tranches[hoverIdx];
        if (OLD_TRANCHES.includes(t.code) && t.total > 0) selectRef.current?.(t.code);
      }
    };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (drag !== "none") {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        if (drag === "orbit") {
          cam.current.theta = THREE.MathUtils.clamp(cam.current.theta - dx * 0.006, -1.4, 1.4);
          cam.current.phi = THREE.MathUtils.clamp(cam.current.phi + dy * 0.005, 0.06, 1.42);
        } else {
          const speed = cam.current.radius * 0.0011;
          cam.current.x = THREE.MathUtils.clamp(cam.current.x - dx * speed, -stageW * 0.45, stageW * 0.45);
          cam.current.y = THREE.MathUtils.clamp(cam.current.y + dy * speed, 0.5, 9.5);
        }
        return;
      }
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      needsRaycast = true;
      if (tooltipRef.current) {
        const tx = Math.min(rect.width - 250, Math.max(12, e.clientX - rect.left + 16));
        const ty = Math.max(12, e.clientY - rect.top - 120);
        tooltipRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      }
    };
    const onLeave = () => {
      drag = "none";
      needsRaycast = false;
      setHover(-1);
    };
    const onContext = (e: MouseEvent) => e.preventDefault();

    canvas.addEventListener("contextmenu", onContext);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    let inView = true;
    let tabVisible = true;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const w = Math.max(1, entry.contentRect.width);
      const h = Math.max(1, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      needsRender = true;
    });
    ro.observe(container);
    const io = new IntersectionObserver(([entry]) => {
      inView = entry?.isIntersecting ?? true;
    }, { threshold: 0.05 });
    io.observe(container);
    const onVisibility = () => {
      tabVisible = document.visibilityState === "visible";
      needsRender = true;
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Libellés HTML (valeur + %) projetés au-dessus des colonnes
    const proj = new THREE.Vector3();
    const placeLabels = (opacity: number) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      columns.forEach((col, i) => {
        const el = labelRefs.current[i];
        if (!el) return;
        const top = col.segments.reduce((s, seg) => s + seg.mesh.scale.y, 0);
        proj.set(col.x, top + 0.35, 0).project(camera);
        const sx = (proj.x * 0.5 + 0.5) * w;
        const sy = (-proj.y * 0.5 + 0.5) * h;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = proj.z < 1 ? opacity.toFixed(2) : "0";
      });
      const zoneEl = zoneRef.current;
      if (zoneEl && zoneWorld) {
        proj.copy(zoneWorld).project(camera);
        zoneEl.style.transform = `translate3d(${((proj.x * 0.5 + 0.5) * w).toFixed(1)}px, ${(
          (-proj.y * 0.5 + 0.5) *
          h
        ).toFixed(1)}px, 0) translate(0, -100%)`;
        zoneEl.style.opacity = proj.z < 1 ? opacity.toFixed(2) : "0";
      }
    };

    let theta = cam.current.theta;
    let phi = cam.current.phi;
    let radius = cam.current.radius;
    let tx = cam.current.x;
    let ty = cam.current.y;
    let start = -1;
    let fpsFrames = 0;
    let rendered = 0;
    let fpsLast = 0;
    let paused = false;
    let idle = 0;
    let raf = 0;

    const adapt = (fps: number) => {
      if (fps < 48 && pixelRatio > minPixelRatio) {
        fastChecks = 0;
        if (++slowChecks >= 2) {
          pixelRatio = Math.max(minPixelRatio, pixelRatio - 0.25);
          renderer.setPixelRatio(pixelRatio);
          slowChecks = 0;
        }
      } else if (fps >= 57 && pixelRatio < maxPixelRatio) {
        slowChecks = 0;
        if (++fastChecks >= 8) {
          pixelRatio = Math.min(maxPixelRatio, pixelRatio + 0.25);
          renderer.setPixelRatio(pixelRatio);
          fastChecks = 0;
        }
      } else {
        slowChecks = 0;
        fastChecks = 0;
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (start < 0) {
        start = now;
        fpsLast = now;
      }
      if (!inView || !tabVisible) {
        paused = true;
        return;
      }
      if (paused) {
        paused = false;
        fpsFrames = 0;
        rendered = 0;
        fpsLast = now;
        needsRender = true;
      }
      fpsFrames++;
      if (now - fpsLast >= 500) {
        const fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
        if (fpsRef.current) fpsRef.current.textContent = `${fps} FPS`;
        if (rendered >= fpsFrames * 0.9) adapt(fps);
        fpsFrames = 0;
        rendered = 0;
        fpsLast = now;
      }

      const rise = Math.min(1, (now - start) / 950);
      const eased = 1 - Math.pow(1 - rise, 3);
      const c = cam.current;
      if (c.autoOrbit && drag === "none") c.theta = Math.sin(now * 0.00045) * 0.7;

      const camDelta = Math.max(
        Math.abs(c.theta - theta),
        Math.abs(c.phi - phi),
        Math.abs(c.radius - radius) * 0.05,
        Math.abs(c.x - tx) * 0.05,
        Math.abs(c.y - ty) * 0.05
      );
      const camMoving = camDelta > 0.00008;
      if (camMoving) {
        theta += (c.theta - theta) * 0.09;
        phi += (c.phi - phi) * 0.09;
        radius += (c.radius - radius) * 0.1;
        tx += (c.x - tx) * 0.1;
        ty += (c.y - ty) * 0.1;
      }
      const horiz = radius * Math.cos(phi);
      camera.position.set(tx + Math.sin(theta) * horiz, ty + Math.sin(phi) * radius, Math.cos(theta) * horiz);
      camera.lookAt(tx, ty, 0);

      if (needsRaycast) {
        needsRaycast = false;
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.intersectObjects(hitboxes, false)[0];
        setHover(hit ? (hit.object.userData.index as number) : -1);
      }

      // Croissance des colonnes (segments empilés)
      let barsMoving = rise < 1;
      columns.forEach((col, i) => {
        const boost = i === hoverIdx ? 1.05 : 1;
        let base = 0;
        col.segments.forEach((seg) => {
          const target = seg.target * eased * boost;
          const d = target - seg.mesh.scale.y;
          if (Math.abs(d) > 0.0008) {
            barsMoving = true;
            seg.mesh.scale.y += d * 0.2;
          }
          seg.mesh.position.y = base;
          base += seg.mesh.scale.y;
        });
        col.cap.position.y = base + 0.03;
      });

      if (ring.visible) {
        const pulse = 1 + Math.sin(now * 0.008) * 0.07;
        ring.scale.set(pulse, pulse, 1);
      }

      const active = camMoving || barsMoving || ring.visible;
      if (active) {
        idle = 0;
        if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
      } else if (++idle === 12 && renderer.getPixelRatio() !== maxPixelRatio) {
        renderer.setPixelRatio(maxPixelRatio);
        needsRender = true;
      }
      if (!(needsRender || active)) return;
      needsRender = false;
      renderer.render(scene, camera);
      rendered++;
      placeLabels(eased);
    };
    raf = requestAnimationFrame(loop);

    // Image HD pour les captures (rendu immédiat puis toDataURL dans la même tâche)
    snapshotRef.current = () => {
      const previous = renderer.getPixelRatio();
      try {
        renderer.setPixelRatio(2);
        renderer.render(scene, camera);
        return canvas.toDataURL("image/png");
      } catch {
        return null;
      } finally {
        renderer.setPixelRatio(previous);
        needsRender = true;
      }
    };

    return () => {
      cancelAnimationFrame(raf);
      snapshotRef.current = null;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("contextmenu", onContext);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (canvas.parentNode === container) container.removeChild(canvas);
    };
  }, [tranches, hasData]);

  const fileName = captureFileName(
    "STOCK-3D",
    data.region,
    data.type,
    data.dateReference ? `REF-${fmtDate(data.dateReference).replace(/\//g, "")}` : null,
    data.societe
  );

  return (
    <section
      ref={cardRef}
      className={`${cs.card} ${isFullscreen ? cs.cardFullscreen : ""}`}
      aria-label="Répartition 3D du stock par ancienneté"
    >
      <div className={cs.header}>
        <div className={cs.headerLeft}>
          <div className={cs.titleRow}>
            <div className={cs.iconPod}>
              <Hourglass size={18} />
            </div>
            <div>
              <div className={cs.kickerRow}>
                <span className={cs.kicker}>
                  WEBGL 3D · DATE REPÈRE {fmtDate(data.dateReference)}
                </span>
                <span className={cs.fpsPill} data-capture-ignore>
                  <Gauge size={11} />
                  <span ref={fpsRef}>60 FPS</span>
                </span>
              </div>
              <h2 className={cs.title}>
                RÉPARTITION 3D PAR ANCIENNETÉ — {activityLabel(data.type).toUpperCase()}
              </h2>
            </div>
          </div>

          <div className={cs.legend}>
            {data.type !== "SAV" && (
              <span className={cs.legendItem}>
                <span className={styles.swatchSolid} />
                RACC (TEINTE PLEINE)
              </span>
            )}
            {data.type !== "RACC" && (
              <span className={cs.legendItem}>
                <span className={styles.swatchLight} />
                SAV (TEINTE CLAIRE)
              </span>
            )}
            {over15 > 0 && (
              <span className={cs.legendItem}>
                <span className={styles.swatchZone} />
                ZONE &gt; 15 J · {fmtInt(over15)} DOSSIERS
              </span>
            )}
          </div>
        </div>

        <div className={cs.controlsRight}>
          <div className={cs.camGroup} data-capture-ignore>
            {(
              [
                ["ISO", Box, "ISO"],
                ["FRONT", Eye, "FACE"],
                ["TOP", LayoutGrid, "DESSUS"],
              ] as const
            ).map(([p, Icon, label]) => (
              <button
                key={p}
                type="button"
                className={`${cs.camBtn} ${preset === p ? cs.camBtnActive : ""}`}
                onClick={() => applyPreset(p)}
                aria-pressed={preset === p}
              >
                <Icon size={13} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {hasData && (
            <CaptureButton targetRef={cardRef} fileName={fileName} label="Capture HD" prepareClone={prepareClone} />
          )}

          <div className={cs.regionPill}>
            <Radar size={13} />
            <span>{regionLabel(data.region).toUpperCase()}</span>
          </div>
        </div>
      </div>

      {!hasData ? (
        <div className={cs.emptyState}>Aucun dossier non clos pour cette sélection.</div>
      ) : (
        <div className={`${cs.viewport} ${isFullscreen ? cs.viewportFullscreen : ""}`}>
          <div ref={mountRef} className={cs.canvasMount} />

          {/* Valeurs projetées au-dessus des colonnes */}
          {tranches.map((t, i) => (
            <div
              key={t.code}
              ref={(el) => {
                labelRefs.current[i] = el;
              }}
              className={styles.valueLabel}
              style={{ "--tranche": TRANCHE_COLORS[t.code] } as React.CSSProperties}
              aria-hidden="true"
            >
              <strong>{fmtInt(t.total)}</strong>
              <span>{fmtPct(t.part)}</span>
            </div>
          ))}
          {over15 > 0 && (
            <div ref={zoneRef} className={styles.zoneLabel} aria-hidden="true">
              &gt; 15 J
            </div>
          )}

          <div className={cs.floatingControlDock} data-capture-ignore>
            <button type="button" className={cs.dockToolBtn} onClick={() => zoomStep(-3.5)} aria-label="Zoom avant" title="Zoom avant">
              <ZoomIn size={16} />
            </button>
            <span ref={zoomLabelRef} className={cs.zoomReadout}>
              100%
            </span>
            <button type="button" className={cs.dockToolBtn} onClick={() => zoomStep(3.5)} aria-label="Zoom arrière" title="Zoom arrière">
              <ZoomOut size={16} />
            </button>
            <span className={cs.dockDivider} />
            <button
              type="button"
              className={`${cs.dockToolBtn} ${autoOrbit ? cs.dockToolActive : ""}`}
              onClick={toggleOrbit}
              aria-label="Orbite automatique"
              aria-pressed={autoOrbit}
              title="Orbite automatique"
            >
              <Orbit size={16} />
            </button>
            <button type="button" className={cs.dockToolBtn} onClick={resetView} aria-label="Réinitialiser la vue" title="Réinitialiser la vue">
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              className={`${cs.dockToolBtn} ${isFullscreen ? cs.dockToolActive : ""}`}
              onClick={() => void toggleFullscreen()}
              aria-label="Mode plein écran"
              title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>

          <div className={cs.orbitHint} data-capture-ignore>
            <Move3d size={13} />
            <span>Glisser : pivoter · Molette : zoom · Clic sur &gt; 15 j : voir les dossiers</span>
          </div>

          <div
            ref={tooltipRef}
            className={`${cs.hudTooltip} ${hovered ? cs.hudTooltipVisible : ""}`}
            data-capture-ignore
          >
            {hovered && (
              <>
                <div className={cs.tooltipHead}>
                  <span className={cs.tooltipWeek}>
                    {hovered.label} · {trancheRange(hovered.minJours, hovered.maxJours)}
                  </span>
                  <span className={cs.tooltipRate}>{fmtPct(hovered.part)}</span>
                </div>
                <div className={cs.tooltipRows}>
                  {data.type !== "SAV" && (
                    <div className={cs.tooltipRow}>
                      <span className={styles.dot} style={{ background: TRANCHE_COLORS[hovered.code] }} />
                      <span>Raccordement</span>
                      <strong>{fmtInt(hovered.racc)}</strong>
                    </div>
                  )}
                  {data.type !== "RACC" && (
                    <div className={cs.tooltipRow}>
                      <span className={`${styles.dot} ${styles.dotLight}`} style={{ background: TRANCHE_COLORS[hovered.code] }} />
                      <span>SAV</span>
                      <strong>{fmtInt(hovered.sav)}</strong>
                    </div>
                  )}
                  {hovered.autres > 0 && (
                    <div className={cs.tooltipRow}>
                      <span className={styles.dot} style={{ background: "#94a3b8" }} />
                      <span>Autres activités</span>
                      <strong>{fmtInt(hovered.autres)}</strong>
                    </div>
                  )}
                  <div className={cs.tooltipRow}>
                    <span className={styles.dot} style={{ background: "#0f172a" }} />
                    <span>Total</span>
                    <strong>{fmtInt(hovered.total)}</strong>
                  </div>
                </div>
                {OLD_TRANCHES.includes(hovered.code) && hovered.total > 0 && (
                  <div className={styles.tooltipHint}>
                    <MousePointerClick size={12} /> Cliquer pour voir les dossiers
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
