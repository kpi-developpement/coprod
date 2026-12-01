"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  Activity,
  Box,
  Compass,
  Eye,
  Gauge,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Move3d,
  Orbit,
  Radar,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { RegionFilter, TypeFilter, WeeklyStatDto } from "@/types/coprod";
import styles from "./WeeklyEvolutionChart.module.css";

interface WeeklyEvolutionChartProps {
  data: WeeklyStatDto[];
  region: RegionFilter;
  type: TypeFilter;
  semaineMax: number | null;
}

type CameraPreset = "ISO" | "CINEMATIC" | "FRONT" | "TOP";

const CAMERA_PRESETS: Record<
  CameraPreset,
  { theta: number; phi: number; zoomFactor: number; targetY: number }
> = {
  ISO: { theta: 0.36, phi: 0.44, zoomFactor: 1.0, targetY: 3.6 },
  CINEMATIC: { theta: -0.54, phi: 0.24, zoomFactor: 0.88, targetY: 4.0 },
  FRONT: { theta: 0.0, phi: 0.14, zoomFactor: 0.96, targetY: 4.0 },
  TOP: { theta: 0.0, phi: 1.32, zoomFactor: 1.08, targetY: 1.0 },
};

const MIN_RADIUS = 9.5;
const MAX_RADIUS = 54;

function createWeekLabelsTexture(
  data: WeeklyStatDto[],
  semaineMax: number | null
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const count = Math.max(data.length, 1);
    const step = count > 28 ? 2 : 1;
    const fontSize = count > 34 ? 26 : count > 20 ? 32 : 38;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    data.forEach((item, idx) => {
      const isPeak = semaineMax !== null && item.semaine === semaineMax;
      if (idx % step !== 0 && idx !== count - 1 && !isPeak) return;

      const x = ((idx + 0.5) / count) * canvas.width;
      ctx.font = `800 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isPeak ? "#7c3aed" : "#475569";
      ctx.fillText(item.label, x, 68);

      ctx.fillStyle = isPeak ? "#7c3aed" : "rgba(225, 29, 72, 0.55)";
      ctx.fillRect(x - 2, 16, 4, 14);
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.anisotropy = 4;
  return texture;
}

export default function WeeklyEvolutionChart({
  data,
  region,
  type,
  semaineMax,
}: WeeklyEvolutionChartProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const fpsRef = useRef<HTMLSpanElement | null>(null);
  const zoomLabelRef = useRef<HTMLSpanElement | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("ISO");
  const [isAutoOrbit, setIsAutoOrbit] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [hoveredWeek, setHoveredWeek] = useState<WeeklyStatDto | null>(null);

  const camControlRef = useRef({
    baseRadius: 27,
    targetTheta: CAMERA_PRESETS.ISO.theta,
    targetPhi: CAMERA_PRESETS.ISO.phi,
    targetRadius: 27,
    targetX: 0,
    targetY: CAMERA_PRESETS.ISO.targetY,
    autoOrbit: false,
  });

  const syncZoomReadout = () => {
    if (!zoomLabelRef.current) return;
    const { baseRadius, targetRadius } = camControlRef.current;
    const pct = Math.round((baseRadius / Math.max(targetRadius, 1)) * 100);
    zoomLabelRef.current.textContent = `${pct}%`;
  };

  const applyCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    const cfg = CAMERA_PRESETS[preset];
    camControlRef.current.targetTheta = cfg.theta;
    camControlRef.current.targetPhi = cfg.phi;
    camControlRef.current.targetRadius = THREE.MathUtils.clamp(
      camControlRef.current.baseRadius * cfg.zoomFactor,
      MIN_RADIUS,
      MAX_RADIUS
    );
    camControlRef.current.targetX = 0;
    camControlRef.current.targetY = cfg.targetY;
    syncZoomReadout();
  };

  const handleZoomStep = (delta: number) => {
    camControlRef.current.targetRadius = THREE.MathUtils.clamp(
      camControlRef.current.targetRadius + delta,
      MIN_RADIUS,
      MAX_RADIUS
    );
    syncZoomReadout();
  };

  const handleResetView = () => {
    setIsAutoOrbit(false);
    camControlRef.current.autoOrbit = false;
    applyCameraPreset("ISO");
  };

  const handleToggleAutoOrbit = () => {
    setIsAutoOrbit((prev) => {
      const next = !prev;
      camControlRef.current.autoOrbit = next;
      return next;
    });
  };

  const handleToggleFullscreen = async () => {
    const el = cardRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignorer si le navigateur bloque le fullscreen
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || data.length === 0) return;

    const initialW = container.clientWidth || 900;
    const initialH = container.clientHeight || 460;

    // 1. Scène & Renderer 60 FPS
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      36,
      initialW / initialH,
      0.1,
      220
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(initialW, initialH);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    // 2. Éclairage studio céramique + rim crimson
    scene.add(new THREE.AmbientLight(0xffffff, 1.15));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.28);
    keyLight.position.set(14, 24, 18);
    scene.add(keyLight);

    const rimCrimson = new THREE.DirectionalLight(0xfb7185, 0.72);
    rimCrimson.position.set(-16, 12, -14);
    scene.add(rimCrimson);

    const fillCool = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    fillCool.position.set(0, 8, -18);
    scene.add(fillCool);

    // 3. Dimensions adaptatives
    const count = data.length;
    const stageWidth = Math.min(Math.max(count * 1.05, 13), 30);
    const slotWidth = stageWidth / count;
    const barW = Math.min(slotWidth * 0.36, 0.48);
    const barD = Math.min(barW * 1.15, 0.5);
    const maxBarHeight = 8.4;

    const maxVolume = Math.max(
      ...data.map((d) => Math.max(d.volumeTotal, d.volumeOk)),
      1
    );

    const autoRadius = Math.max(21, stageWidth * 0.96);
    camControlRef.current.baseRadius = autoRadius;
    camControlRef.current.targetRadius = autoRadius;
    camControlRef.current.targetX = 0;
    syncZoomReadout();

    // 4. Plateau Céramique 3D
    const disposables: Array<{ dispose: () => void }> = [];

    const stageGeo = new THREE.BoxGeometry(stageWidth + 2.4, 0.24, 5.4);
    const stageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.05,
    });
    const stageMesh = new THREE.Mesh(stageGeo, stageMat);
    stageMesh.position.set(0, -0.14, 0.2);
    scene.add(stageMesh);
    disposables.push(stageGeo, stageMat);

    const edgeGeo = new THREE.BoxGeometry(stageWidth + 2.4, 0.05, 0.07);
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
    const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
    edgeMesh.position.set(0, -0.01, 2.92);
    scene.add(edgeMesh);
    disposables.push(edgeGeo, edgeMat);

    // Grille de référence horizontale
    const gridPoints: THREE.Vector3[] = [];
    for (let step = 1; step <= 4; step++) {
      const y = (maxBarHeight / 4) * step;
      gridPoints.push(
        new THREE.Vector3(-stageWidth / 2 - 0.6, y, -1.65),
        new THREE.Vector3(stageWidth / 2 + 0.6, y, -1.65)
      );
    }
    const gridGeo = new THREE.BufferGeometry().setFromPoints(gridPoints);
    const gridMat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.6,
    });
    scene.add(new THREE.LineSegments(gridGeo, gridMat));
    disposables.push(gridGeo, gridMat);

    // Labels Semaines (1 seul CanvasTexture -> 0 coût FPS)
    const labelTex = createWeekLabelsTexture(data, semaineMax);
    const labelGeo = new THREE.PlaneGeometry(stageWidth, 1.35);
    const labelMat = new THREE.MeshBasicMaterial({
      map: labelTex,
      transparent: true,
      depthWrite: false,
    });
    const labelPlane = new THREE.Mesh(labelGeo, labelMat);
    labelPlane.rotation.x = -Math.PI / 2;
    labelPlane.position.set(0, 0.01, 2.15);
    scene.add(labelPlane);
    disposables.push(labelTex, labelGeo, labelMat);

    // 5. Colonnes 3D + Hitboxes
    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    unitBoxGeo.translate(0, 0.5, 0);
    disposables.push(unitBoxGeo);

    const capGeo = new THREE.BoxGeometry(barW * 1.04, 0.08, barD * 1.04);
    disposables.push(capGeo);

    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0x881337,
      emissiveIntensity: 0.14,
      roughness: 0.24,
      metalness: 0.16,
    });

    const peakMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: 0x5b21b6,
      emissiveIntensity: 0.28,
      roughness: 0.2,
      metalness: 0.22,
    });

    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x059669,
      emissive: 0x064e3b,
      emissiveIntensity: 0.14,
      roughness: 0.24,
      metalness: 0.15,
    });

    const hoverCrimsonMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.25,
    });

    const hoverEmeraldMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.4,
      roughness: 0.16,
      metalness: 0.22,
    });

    const capWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.push(
      crimsonMat,
      peakMat,
      emeraldMat,
      hoverCrimsonMat,
      hoverEmeraldMat,
      capWhiteMat,
      hitboxMat
    );

    interface WeekBarEntry {
      index: number;
      x: number;
      totalMesh: THREE.Mesh;
      okMesh: THREE.Mesh;
      capMesh: THREE.Mesh;
      targetTotalH: number;
      targetOkH: number;
      isPeak: boolean;
    }

    const barEntries: WeekBarEntry[] = [];
    const hitboxes: THREE.Mesh[] = [];
    const curvePoints: THREE.Vector3[] = [];
    let peakBeacon: THREE.Mesh | null = null;

    data.forEach((item, idx) => {
      const x = -stageWidth / 2 + (idx + 0.5) * slotWidth;
      const isPeak = semaineMax !== null && item.semaine === semaineMax;

      const targetTotalH = Math.max(
        0.12,
        (item.volumeTotal / maxVolume) * maxBarHeight
      );
      const targetOkH = Math.max(
        0.08,
        (item.volumeOk / maxVolume) * maxBarHeight
      );

      const totalMesh = new THREE.Mesh(
        unitBoxGeo,
        isPeak ? peakMat : crimsonMat
      );
      totalMesh.position.set(x - barW * 0.48, 0, -0.22);
      totalMesh.scale.set(barW, 0.01, barD);
      scene.add(totalMesh);

      const capMesh = new THREE.Mesh(capGeo, capWhiteMat);
      capMesh.position.set(x - barW * 0.48, 0.04, -0.22);
      scene.add(capMesh);

      const okMesh = new THREE.Mesh(unitBoxGeo, emeraldMat);
      okMesh.position.set(x + barW * 0.48, 0, 0.28);
      okMesh.scale.set(barW * 0.92, 0.01, barD * 0.92);
      scene.add(okMesh);

      if (isPeak) {
        const crystalGeo = new THREE.OctahedronGeometry(0.32, 0);
        const crystalMat = new THREE.MeshStandardMaterial({
          color: 0x8b5cf6,
          emissive: 0x7c3aed,
          emissiveIntensity: 0.6,
          roughness: 0.15,
          metalness: 0.4,
        });
        peakBeacon = new THREE.Mesh(crystalGeo, crystalMat);
        peakBeacon.position.set(x - barW * 0.48, targetTotalH + 0.95, -0.22);
        scene.add(peakBeacon);
        disposables.push(crystalGeo, crystalMat);
      }

      const rateY =
        1.1 +
        (Math.min(100, Math.max(0, item.taux)) / 100) * (maxBarHeight + 0.8);
      curvePoints.push(new THREE.Vector3(x, rateY, 1.05));

      const hitGeo = new THREE.BoxGeometry(
        slotWidth * 0.96,
        maxBarHeight + 2.4,
        2.8
      );
      const hitMesh = new THREE.Mesh(hitGeo, hitboxMat);
      hitMesh.position.set(x, (maxBarHeight + 2.4) / 2, 0.15);
      hitMesh.userData = { weekIndex: idx };
      scene.add(hitMesh);
      hitboxes.push(hitMesh);
      disposables.push(hitGeo);

      barEntries.push({
        index: idx,
        x,
        totalMesh,
        okMesh,
        capMesh,
        targetTotalH,
        targetOkH,
        isPeak,
      });
    });

    // 6. Courbe 3D lumineuse (% Taux) + Nœuds InstancedMesh
    if (curvePoints.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(curvePoints);
      const tubeSegments = Math.min(curvePoints.length * 8, 180);
      const tubeGeo = new THREE.TubeGeometry(curve, tubeSegments, 0.085, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0x059669,
        emissive: 0x10b981,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.25,
      });
      scene.add(new THREE.Mesh(tubeGeo, tubeMat));
      disposables.push(tubeGeo, tubeMat);
    }

    const nodeGeo = new THREE.SphereGeometry(0.14, 12, 12);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      roughness: 0.15,
    });
    const nodeInstances = new THREE.InstancedMesh(
      nodeGeo,
      nodeMat,
      curvePoints.length
    );
    const dummy = new THREE.Object3D();
    curvePoints.forEach((pt, idx) => {
      dummy.position.copy(pt);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      nodeInstances.setMatrixAt(idx, dummy.matrix);
    });
    nodeInstances.instanceMatrix.needsUpdate = true;
    scene.add(nodeInstances);
    disposables.push(nodeGeo, nodeMat);

    // Anneau scanner laser
    const ringGeo = new THREE.RingGeometry(
      slotWidth * 0.42,
      slotWidth * 0.52,
      24
    );
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe11d48,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const hoverRing = new THREE.Mesh(ringGeo, ringMat);
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.position.set(0, 0.03, 0);
    hoverRing.visible = false;
    scene.add(hoverRing);
    disposables.push(ringGeo, ringMat);

    // 7. Interactions Souris (Orbit, Pan Clic-Droit/Shift, Zoom Molette, Raycast)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(-99, -99);
    let dragMode: "none" | "orbit" | "pan" = "none";
    let lastPointerX = 0;
    let lastPointerY = 0;
    let needsRaycast = false;
    let activeHoverIdx = -1;

    const canvasEl = renderer.domElement;

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoomDelta = e.deltaY * 0.018;
      camControlRef.current.targetRadius = THREE.MathUtils.clamp(
        camControlRef.current.targetRadius + zoomDelta,
        MIN_RADIUS,
        MAX_RADIUS
      );
      syncZoomReadout();
    };

    const handlePointerDown = (e: PointerEvent) => {
      dragMode = e.button === 2 || e.shiftKey ? "pan" : "orbit";
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      canvasEl.setPointerCapture(e.pointerId);
    };

    const handlePointerUp = (e: PointerEvent) => {
      dragMode = "none";
      if (canvasEl.hasPointerCapture(e.pointerId)) {
        canvasEl.releasePointerCapture(e.pointerId);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvasEl.getBoundingClientRect();

      if (dragMode !== "none") {
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;

        if (dragMode === "orbit") {
          camControlRef.current.targetTheta = THREE.MathUtils.clamp(
            camControlRef.current.targetTheta - dx * 0.006,
            -1.4,
            1.4
          );
          camControlRef.current.targetPhi = THREE.MathUtils.clamp(
            camControlRef.current.targetPhi + dy * 0.005,
            0.06,
            1.42
          );
        } else if (dragMode === "pan") {
          const panSpeed = camControlRef.current.targetRadius * 0.0011;
          camControlRef.current.targetX = THREE.MathUtils.clamp(
            camControlRef.current.targetX - dx * panSpeed,
            -stageWidth * 0.45,
            stageWidth * 0.45
          );
          camControlRef.current.targetY = THREE.MathUtils.clamp(
            camControlRef.current.targetY + dy * panSpeed,
            0.5,
            9.5
          );
        }
        return;
      }

      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      needsRaycast = true;

      if (tooltipRef.current) {
        const xPos = Math.min(
          rect.width - 235,
          Math.max(12, e.clientX - rect.left + 16)
        );
        const yPos = Math.max(12, e.clientY - rect.top - 96);
        tooltipRef.current.style.transform = `translate3d(${xPos}px, ${yPos}px, 0)`;
      }
    };

    const handlePointerLeave = () => {
      dragMode = "none";
      needsRaycast = false;
      if (activeHoverIdx !== -1) {
        const prev = barEntries[activeHoverIdx];
        if (prev) {
          prev.totalMesh.material = prev.isPeak ? peakMat : crimsonMat;
          prev.okMesh.material = emeraldMat;
        }
        activeHoverIdx = -1;
        hoverRing.visible = false;
        setHoveredWeek(null);
      }
    };

    canvasEl.addEventListener("contextmenu", handleContextMenu);
    canvasEl.addEventListener("wheel", handleWheel, { passive: false });
    canvasEl.addEventListener("pointerdown", handlePointerDown);
    canvasEl.addEventListener("pointerup", handlePointerUp);
    canvasEl.addEventListener("pointermove", handlePointerMove);
    canvasEl.addEventListener("pointerleave", handlePointerLeave);

    // 8. Observers pour 60 FPS garantis
    let isInViewport = true;
    let isTabVisible = true;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, entry.contentRect.width);
      const h = Math.max(1, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isInViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

    const handleVisibility = () => {
      isTabVisible = document.visibilityState === "visible";
    };
    document.addEventListener("visibilitychange", handleVisibility);

    // 9. Boucle d'animation 60 FPS
    let currentTheta = camControlRef.current.targetTheta;
    let currentPhi = camControlRef.current.targetPhi;
    let currentRadius = camControlRef.current.targetRadius;
    let currentTargetX = camControlRef.current.targetX;
    let currentTargetY = camControlRef.current.targetY;

    const animStart = performance.now();
    let fpsFrames = 0;
    let fpsLastCheck = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (!isInViewport || !isTabVisible) return;

      fpsFrames++;
      if (now - fpsLastCheck >= 500) {
        const fps = Math.min(
          60,
          Math.round((fpsFrames * 1000) / (now - fpsLastCheck))
        );
        if (fpsRef.current) {
          fpsRef.current.textContent = `${fps} FPS`;
        }
        fpsFrames = 0;
        fpsLastCheck = now;
      }

      const riseProgress = Math.min(1, (now - animStart) / 900);
      const easedRise = 1 - Math.pow(1 - riseProgress, 3);

      const ctrl = camControlRef.current;

      // Auto-Orbit cinématique doux quand activé et hors drag
      if (ctrl.autoOrbit && dragMode === "none") {
        ctrl.targetTheta = Math.sin(now * 0.00045) * 0.65;
      }

      currentTheta += (ctrl.targetTheta - currentTheta) * 0.09;
      currentPhi += (ctrl.targetPhi - currentPhi) * 0.09;
      currentRadius += (ctrl.targetRadius - currentRadius) * 0.1;
      currentTargetX += (ctrl.targetX - currentTargetX) * 0.1;
      currentTargetY += (ctrl.targetY - currentTargetY) * 0.1;

      const horizDist = currentRadius * Math.cos(currentPhi);
      camera.position.set(
        currentTargetX + Math.sin(currentTheta) * horizDist,
        currentTargetY + Math.sin(currentPhi) * currentRadius,
        Math.cos(currentTheta) * horizDist
      );
      camera.lookAt(currentTargetX, currentTargetY, 0);

      if (needsRaycast) {
        needsRaycast = false;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(hitboxes, false);
        const hitIdx =
          hits.length > 0 ? (hits[0].object.userData.weekIndex as number) : -1;

        if (hitIdx !== activeHoverIdx) {
          if (activeHoverIdx !== -1 && barEntries[activeHoverIdx]) {
            const oldEntry = barEntries[activeHoverIdx];
            oldEntry.totalMesh.material = oldEntry.isPeak
              ? peakMat
              : crimsonMat;
            oldEntry.okMesh.material = emeraldMat;
          }

          activeHoverIdx = hitIdx;

          if (activeHoverIdx !== -1 && barEntries[activeHoverIdx]) {
            const newEntry = barEntries[activeHoverIdx];
            newEntry.totalMesh.material = newEntry.isPeak
              ? peakMat
              : hoverCrimsonMat;
            newEntry.okMesh.material = hoverEmeraldMat;
            hoverRing.position.set(newEntry.x, 0.03, 0);
            hoverRing.visible = true;
            setHoveredWeek(data[activeHoverIdx]);
          } else {
            hoverRing.visible = false;
            setHoveredWeek(null);
          }
        }
      }

      for (let i = 0; i < barEntries.length; i++) {
        const entry = barEntries[i];
        const hoverBoost = i === activeHoverIdx ? 1.07 : 1.0;
        const hTotal = entry.targetTotalH * easedRise * hoverBoost;
        const hOk = entry.targetOkH * easedRise * hoverBoost;

        entry.totalMesh.scale.y += (hTotal - entry.totalMesh.scale.y) * 0.18;
        entry.okMesh.scale.y += (hOk - entry.okMesh.scale.y) * 0.18;
        entry.capMesh.position.y = entry.totalMesh.scale.y + 0.04;
      }

      if (peakBeacon) {
        peakBeacon.rotation.y = now * 0.0018;
        peakBeacon.position.y =
          maxBarHeight + 0.85 + Math.sin(now * 0.003) * 0.18;
      }

      if (hoverRing.visible) {
        const pulse = 1 + Math.sin(now * 0.008) * 0.08;
        hoverRing.scale.set(pulse, pulse, 1);
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      canvasEl.removeEventListener("contextmenu", handleContextMenu);
      canvasEl.removeEventListener("wheel", handleWheel);
      canvasEl.removeEventListener("pointerdown", handlePointerDown);
      canvasEl.removeEventListener("pointerup", handlePointerUp);
      canvasEl.removeEventListener("pointermove", handlePointerMove);
      canvasEl.removeEventListener("pointerleave", handlePointerLeave);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (canvasEl.parentNode === container) {
        container.removeChild(canvasEl);
      }
    };
  }, [data, semaineMax]);

  const activityLabel =
    type === "SAV" ? "SAV" : type === "RACC" ? "RACC" : "RACC & SAV";
  const regionLabel =
    region === "REUNION" ? "LA RÉUNION · 974" : "MAYOTTE · 976";

  const echecsHover = hoveredWeek
    ? Math.max(0, hoveredWeek.volumeTotal - hoveredWeek.volumeOk)
    : 0;

  return (
    <section
      ref={cardRef}
      className={`${styles.card} ${isFullscreen ? styles.cardFullscreen : ""}`}
    >
      {/* Header Telemetry 3D */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.titleRow}>
            <div className={styles.iconPod}>
              <Activity size={18} />
            </div>
            <div>
              <div className={styles.kickerRow}>
                <span className={styles.kicker}>
                  WEBGL 3D ENGINE · S1 → S
                  {data.length > 0 ? data[data.length - 1].semaine : "--"}
                </span>
                <span className={styles.fpsPill}>
                  <Gauge size={11} />
                  <span ref={fpsRef}>60 FPS</span>
                </span>
              </div>
              <h2 className={styles.title}>
                ÉVOLUTION 3D HEBDOMADAIRE — ACTIVITÉ {activityLabel}
              </h2>
            </div>
          </div>

          <div className={styles.legend}>
            <span className={styles.legendItem}>
              <span className={styles.swatchCrimson} />
              VOLUME TOTAL
            </span>
            <span className={styles.legendItem}>
              <span className={styles.swatchEmerald} />
              VOLUME OK
            </span>
            {semaineMax && (
              <span className={styles.legendItem}>
                <span className={styles.swatchViolet} />
                PIC MAX (S{semaineMax})
              </span>
            )}
            <span className={styles.legendItem}>
              <span className={styles.swatchLine} />
              TUBE 3D % {activityLabel}
            </span>
          </div>
        </div>

        {/* Contrôles Caméra 3D */}
        <div className={styles.controlsRight}>
          <div className={styles.camGroup}>
            <button
              type="button"
              className={`${styles.camBtn} ${
                cameraPreset === "ISO" ? styles.camBtnActive : ""
              }`}
              onClick={() => applyCameraPreset("ISO")}
            >
              <Box size={13} />
              <span>ISO</span>
            </button>
            <button
              type="button"
              className={`${styles.camBtn} ${
                cameraPreset === "CINEMATIC" ? styles.camBtnActive : ""
              }`}
              onClick={() => applyCameraPreset("CINEMATIC")}
            >
              <Compass size={13} />
              <span>CINÉ</span>
            </button>
            <button
              type="button"
              className={`${styles.camBtn} ${
                cameraPreset === "FRONT" ? styles.camBtnActive : ""
              }`}
              onClick={() => applyCameraPreset("FRONT")}
            >
              <Eye size={13} />
              <span>FACE</span>
            </button>
            <button
              type="button"
              className={`${styles.camBtn} ${
                cameraPreset === "TOP" ? styles.camBtnActive : ""
              }`}
              onClick={() => applyCameraPreset("TOP")}
            >
              <LayoutGrid size={13} />
              <span>TOP</span>
            </button>
          </div>

          <div className={styles.regionPill}>
            <Radar size={13} />
            <span>{regionLabel}</span>
          </div>
        </div>
      </div>

      {/* Scène WebGL Three.js + Dock Zoom/Orbit Flottant */}
      {data.length === 0 ? (
        <div className={styles.emptyState}>
          Aucune donnée hebdomadaire disponible pour initialiser la scène 3D.
        </div>
      ) : (
        <div
          className={`${styles.viewport} ${
            isFullscreen ? styles.viewportFullscreen : ""
          }`}
        >
          <div ref={mountRef} className={styles.canvasMount} />

          {/* Floating Zoom / Orbit / Fullscreen Control Dock */}
          <div className={styles.floatingControlDock}>
            <button
              type="button"
              className={styles.dockToolBtn}
              onClick={() => handleZoomStep(-3.5)}
              title="Zoom avant (Molette haut)"
              aria-label="Zoom avant"
            >
              <ZoomIn size={16} />
            </button>

            <span ref={zoomLabelRef} className={styles.zoomReadout}>
              100%
            </span>

            <button
              type="button"
              className={styles.dockToolBtn}
              onClick={() => handleZoomStep(3.5)}
              title="Zoom arrière (Molette bas)"
              aria-label="Zoom arrière"
            >
              <ZoomOut size={16} />
            </button>

            <span className={styles.dockDivider} />

            <button
              type="button"
              className={`${styles.dockToolBtn} ${
                isAutoOrbit ? styles.dockToolActive : ""
              }`}
              onClick={handleToggleAutoOrbit}
              title="Activer / couper l'orbite cinématique automatique"
              aria-label="Orbite automatique"
            >
              <Orbit size={16} />
            </button>

            <button
              type="button"
              className={styles.dockToolBtn}
              onClick={handleResetView}
              title="Réinitialiser la caméra, le zoom et le cadrage"
              aria-label="Réinitialiser la vue"
            >
              <RotateCcw size={15} />
            </button>

            <button
              type="button"
              className={`${styles.dockToolBtn} ${
                isFullscreen ? styles.dockToolActive : ""
              }`}
              onClick={() => void handleToggleFullscreen()}
              title={isFullscreen ? "Quitter le plein écran" : "Mode plein écran"}
              aria-label="Mode plein écran"
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>

          {/* Hint interaction 3D */}
          <div className={styles.orbitHint}>
            <Move3d size={13} />
            <span>
              Glisser : Pivoter · Molette : Zoom · Clic droit / Shift : Déplacer
            </span>
          </div>

          {/* Floating HUD Tooltip */}
          <div
            ref={tooltipRef}
            className={`${styles.hudTooltip} ${
              hoveredWeek ? styles.hudTooltipVisible : ""
            }`}
          >
            {hoveredWeek && (
              <>
                <div className={styles.tooltipHead}>
                  <span className={styles.tooltipWeek}>
                    SEMAINE {hoveredWeek.label}
                  </span>
                  <span className={styles.tooltipRate}>
                    {hoveredWeek.taux.toFixed(1).replace(".", ",")} %
                  </span>
                </div>
                <div className={styles.tooltipRows}>
                  <div className={styles.tooltipRow}>
                    <span className={styles.dotCrimson} />
                    <span>Volume Total</span>
                    <strong>
                      {hoveredWeek.volumeTotal.toLocaleString("fr-FR")}
                    </strong>
                  </div>
                  <div className={styles.tooltipRow}>
                    <span className={styles.dotEmerald} />
                    <span>Volume OK</span>
                    <strong>
                      {hoveredWeek.volumeOk.toLocaleString("fr-FR")}
                    </strong>
                  </div>
                  <div className={styles.tooltipRow}>
                    <span className={styles.dotAmber} />
                    <span>Échecs / Non-clos</span>
                    <strong>{echecsHover.toLocaleString("fr-FR")}</strong>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}