import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { CAMERA_PRESET_MAP } from "../presets";

interface MosqueCameraRigProps {
  reducedMotion: boolean;
}

/** Batas aman ruang interior & pelataran eksterior dalam satu koordinat dunia terpadu. */
const INTERIOR_BOUNDS = {
  minX: -12.6,
  maxX: 12.6,
  minY: 0.95,
  maxY: 11.4,
  minZ: -15.8,
  maxZ: 17.5,
} as const;

const EXTERIOR_BOUNDS = {
  minX: -36.0,
  maxX: 36.0,
  minY: 0.72,
  maxY: 36.0,
  minZ: -26.0,
  maxZ: 66.5,
} as const;

const GUIDED_EXTERIOR_WAYPOINTS: readonly { pos: [number, number, number]; target: [number, number, number] }[] = [
  { pos: [-10.8, 2.85, 54.5], target: [1.6, 7.6, 15.5] },
  { pos: [-5.8, 1.8, 49.0], target: [0.0, 6.4, 15.0] },
  { pos: [14.5, 3.6, 44.0], target: [-4.5, 6.2, 20.0] },
  { pos: [0.0, 2.5, 29.5], target: [0.0, 4.4, 8.0] },
  { pos: [-12.5, 11.5, 36.5], target: [0.0, 17.5, 2.0] },
];

const GUIDED_INTERIOR_WAYPOINTS: readonly { pos: [number, number, number]; target: [number, number, number] }[] = [
  { pos: [0, 2.65, 14.4], target: [0, 3.05, -14.5] },
  { pos: [-7.8, 3.6, 8.0], target: [2.2, 4.2, -13.0] },
  { pos: [2.4, 2.3, -6.5], target: [0.4, 3.2, -17.6] },
  { pos: [6.8, 3.2, 2.5], target: [-6.5, 4.8, -6.0] },
  { pos: [-2.6, 8.8, 9.2], target: [0, 1.8, -6.5] },
];

function clampForZone(v: Vector3, zone: "exterior" | "interior", inDoorway: boolean): void {
  if (inDoorway) {
    v.x = MathUtils.clamp(v.x, -1.85, 1.85);
    v.y = MathUtils.clamp(v.y, 1.1, 4.8);
    v.z = MathUtils.clamp(v.z, 14.0, 26.0);
    return;
  }
  const b = zone === "interior" ? INTERIOR_BOUNDS : EXTERIOR_BOUNDS;
  v.x = MathUtils.clamp(v.x, b.minX, b.maxX);
  v.y = MathUtils.clamp(v.y, b.minY, b.maxY);
  v.z = MathUtils.clamp(v.z, b.minZ, b.maxZ);
}

/**
 * Sistem kamera terpadu Eksterior + Pelataran + Transisi Mulus Menembus Gerbang + Interior:
 * - Satu sistem koordinat dunia (Z > 18.2 = Pelataran Eksterior, Z < 18.2 = Aula Interior),
 * - Transisi bertahap melewati tangga marmer & daun pintu kayu ganda saat Masuk Masjid / Keluar ke Pelataran,
 * - Deteksi kedekatan gerbang utama secara real-time untuk prompt kontekstual,
 * - Orbit / Zoom / Pan, Tur Otomatis, serta Eksplorasi Jalan Kaki (WASD) yang bisa berjalan langsung dari pelataran menembus pintu ke dalam masjid!
 */
export function MosqueCameraRig({ reducedMotion }: MosqueCameraRigProps) {
  const { camera, size, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  const cameraPreset = useMosqueSimulator((s) => s.cameraPreset);
  const cameraMode = useMosqueSimulator((s) => s.cameraMode);
  const zone = useMosqueSimulator((s) => s.zone);
  const portalTransition = useMosqueSimulator((s) => s.portalTransition);
  const transitionNonce = useMosqueSimulator((s) => s.cameraTransitionNonce);

  const isTransitioning = useRef(false);
  const desiredPos = useRef(new Vector3(-9.6, 3.25, 62.0));
  const desiredTarget = useRef(new Vector3(1.0, 6.2, 21.0));
  const desiredFov = useRef(52);
  const waypointTimer = useRef(0);

  // Rangkaian waypoint untuk transisi fisik mulus melewati gerbang utama (bukan teleportasi!)
  const portalQueue = useRef<{ pos: Vector3; target: Vector3; fov: number }[]>([]);

  // State eksplorasi First-Person (WASD + drag look)
  const keysRef = useRef<Set<string>>(new Set());
  const fpsYaw = useRef(0);
  const fpsPitch = useRef(0.04);
  const draggingFps = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });
  const forwardVec = useRef(new Vector3());
  const rightVec = useRef(new Vector3());
  const lastNearRef = useRef(false);

  // Setiap kali preset / transisi portal berubah, susun rute kamera mulus
  useEffect(() => {
    const preset = CAMERA_PRESET_MAP[cameraPreset];
    if (!preset) return;

    const finalPos = new Vector3(...preset.position);
    const finalTarget = new Vector3(...preset.target);

    if (reducedMotion && controlsRef.current) {
      portalQueue.current = [];
      camera.position.copy(finalPos);
      controlsRef.current.target.copy(finalTarget);
      controlsRef.current.update();
      isTransitioning.current = false;
      desiredPos.current.copy(finalPos);
      desiredTarget.current.copy(finalTarget);
      desiredFov.current = preset.fov;
      if (portalTransition !== "idle") useMosqueSimulator.getState().setPortalTransition("idle");
      return;
    }

    if (portalTransition === "entering") {
      // Meluncur naik tangga marmer -> menembus gerbang pishtaq terbuka (Z=18.2) -> masuk ke aula interior!
      portalQueue.current = [
        { pos: new Vector3(0, 2.35, 25.5), target: new Vector3(0, 3.3, 4.0), fov: 46 },
        { pos: new Vector3(0, 2.45, 17.6), target: new Vector3(0, 3.1, -12.0), fov: 46 },
        { pos: finalPos, target: finalTarget, fov: preset.fov },
      ];
    } else if (portalTransition === "exiting") {
      // Meluncur keluar dari aula -> menembus gerbang utama -> menatap pelataran & kolam refleksi!
      portalQueue.current = [
        { pos: new Vector3(0, 2.45, 16.4), target: new Vector3(0, 3.2, 34.0), fov: 46 },
        { pos: new Vector3(0, 2.55, 27.0), target: new Vector3(0, 5.2, 16.0), fov: 46 },
        { pos: finalPos, target: finalTarget, fov: preset.fov },
      ];
    } else {
      portalQueue.current = [];
    }

    const first = portalQueue.current.shift();
    if (first) {
      desiredPos.current.copy(first.pos);
      desiredTarget.current.copy(first.target);
      desiredFov.current = first.fov;
    } else {
      desiredPos.current.copy(finalPos);
      desiredTarget.current.copy(finalTarget);
      desiredFov.current = preset.fov;
    }
    waypointTimer.current = 0;
    isTransitioning.current = true;
  }, [cameraPreset, transitionNonce, portalTransition, reducedMotion, camera]);

  // Inisialisasi mode jalan kaki FPS
  useEffect(() => {
    if (cameraMode !== "fps") return;
    isTransitioning.current = false;
    portalQueue.current = [];
    const dir = new Vector3();
    camera.getWorldDirection(dir);
    fpsYaw.current = Math.atan2(-dir.x, -dir.z);
    fpsPitch.current = MathUtils.clamp(Math.asin(MathUtils.clamp(dir.y, -0.9, 0.9)), -0.62, 0.72);
  }, [cameraMode, camera]);

  // Listener keyboard & pointer untuk mode FPS
  useEffect(() => {
    if (cameraMode !== "fps") return;
    const dom = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onPointerDown = (e: PointerEvent) => {
      draggingFps.current = true;
      lastPointer.current = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingFps.current) return;
      const dx = e.clientX - lastPointer.current.x;
      const dy = e.clientY - lastPointer.current.y;
      lastPointer.current = { x: e.clientX, y: e.clientY };
      fpsYaw.current -= dx * 0.0042;
      fpsPitch.current = MathUtils.clamp(fpsPitch.current - dy * 0.0036, -0.62, 0.72);
    };
    const onPointerUp = () => {
      draggingFps.current = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    const keys = keysRef.current;

    return () => {
      keys.clear();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [cameraMode, gl]);

  useFrame((state, delta) => {
    const d = Math.min(delta, 0.08);
    const aspect = size.width / Math.max(1, size.height);
    const responsiveFovOffset = aspect < 0.75 ? 11 : aspect < 1.1 ? 5 : 0;

    if (camera instanceof PerspectiveCamera) {
      const targetFov = desiredFov.current + responsiveFovOffset;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = MathUtils.damp(camera.fov, targetFov, 4.5, d);
        camera.updateProjectionMatrix();
      }
    }

    // Deteksi kedekatan dengan Gerbang Utama (Z ∈ [11..33], |X| < 8.5, Y < 8.5)
    const isNear = Math.abs(camera.position.x) < 8.5 && camera.position.z > 11.5 && camera.position.z < 33.5 && camera.position.y < 8.5;
    if (isNear !== lastNearRef.current) {
      lastNearRef.current = isNear;
      useMosqueSimulator.getState().setNearEntrance(isNear);
    }

    // 1. Mode Eksplorasi Orang Pertama (FPS) — bisa berjalan mulus dari pelataran menembus gerbang masuk ke interior!
    if (cameraMode === "fps") {
      const speed = 5.4 * d;
      const yaw = fpsYaw.current;
      forwardVec.current.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      rightVec.current.set(Math.cos(yaw), 0, -Math.sin(yaw));

      const keys = keysRef.current;
      const nextPos = camera.position.clone();
      if (keys.has("KeyW") || keys.has("ArrowUp")) nextPos.addScaledVector(forwardVec.current, speed);
      if (keys.has("KeyS") || keys.has("ArrowDown")) nextPos.addScaledVector(forwardVec.current, -speed);
      if (keys.has("KeyD") || keys.has("ArrowRight")) nextPos.addScaledVector(rightVec.current, speed);
      if (keys.has("KeyA") || keys.has("ArrowLeft")) nextPos.addScaledVector(rightVec.current, -speed);

      // Kolisi lembut terhadap dinding Selatan kecuali melalui bukaan pintu utama (|X| < 1.9)
      const crossingSouthWall = (camera.position.z > 18.2 && nextPos.z <= 18.2) || (camera.position.z <= 18.2 && nextPos.z > 18.2);
      if (crossingSouthWall && Math.abs(nextPos.x) > 1.85) {
        nextPos.z = camera.position.z;
      }
      // Hindari tercebur ke dalam kolam refleksi (X ∈ [-5.4, 5.4], Z ∈ [29.0, 53.5])
      if (Math.abs(nextPos.x) < 5.6 && nextPos.z > 28.8 && nextPos.z < 53.7) {
        if (Math.abs(camera.position.x) >= 5.6) nextPos.x = camera.position.x;
        else nextPos.z = camera.position.z;
      }

      // Elevasi tinggi mata otomatis naik-turun mulus saat menapaki tangga marmer (Z = 22.4 -> 18.8)
      const stairFactor = 1 - MathUtils.clamp((nextPos.z - 18.8) / 3.8, 0, 1);
      const targetEyeY = MathUtils.lerp(1.08, 1.68, stairFactor);
      nextPos.y = MathUtils.damp(camera.position.y, targetEyeY, 7, d);

      // Batas ruang aktif
      const inInterior = nextPos.z < 18.0 && Math.abs(nextPos.x) < 13.5;
      clampForZone(nextPos, inInterior ? "interior" : "exterior", Math.abs(nextPos.x) < 1.85 && nextPos.z >= 16.5 && nextPos.z <= 21.0);
      camera.position.copy(nextPos);

      // Sinkronkan status zona secara otomatis ketika berjalan melewati pintu
      const detectedZone = inInterior ? "interior" : "exterior";
      if (detectedZone !== useMosqueSimulator.getState().zone) {
        useMosqueSimulator.getState().setZoneDirect(detectedZone);
      }

      const lookDist = 6;
      const cosP = Math.cos(fpsPitch.current);
      const tx = camera.position.x - Math.sin(yaw) * cosP * lookDist;
      const ty = camera.position.y + Math.sin(fpsPitch.current) * lookDist;
      const tz = camera.position.z - Math.cos(yaw) * cosP * lookDist;
      camera.lookAt(tx, ty, tz);
      return;
    }

    const controls = controlsRef.current;
    if (!controls) return;

    // 2. Mode Tur Terpandu (Guided Tour sesuai zona aktif Eksterior / Interior)
    if (cameraMode === "guided" && !reducedMotion) {
      const waypoints = zone === "exterior" ? GUIDED_EXTERIOR_WAYPOINTS : GUIDED_INTERIOR_WAYPOINTS;
      const segDuration = 8.5;
      const total = waypoints.length;
      const cycle = (state.clock.elapsedTime / segDuration) % total;
      const i0 = Math.floor(cycle);
      const i1 = (i0 + 1) % total;
      const rawT = cycle - i0;
      const t = rawT * rawT * (3 - 2 * rawT);

      const a = waypoints[i0]!;
      const b = waypoints[i1]!;
      desiredPos.current.set(
        MathUtils.lerp(a.pos[0], b.pos[0], t),
        MathUtils.lerp(a.pos[1], b.pos[1], t),
        MathUtils.lerp(a.pos[2], b.pos[2], t),
      );
      desiredTarget.current.set(
        MathUtils.lerp(a.target[0], b.target[0], t),
        MathUtils.lerp(a.target[1], b.target[1], t),
        MathUtils.lerp(a.target[2], b.target[2], t),
      );

      camera.position.lerp(desiredPos.current, 1 - Math.exp(-2.1 * d));
      controls.target.lerp(desiredTarget.current, 1 - Math.exp(-2.1 * d));
      controls.update();
      return;
    }

    // 3. Mode Orbit + Transisi Mulus Preset & Transisi Menembus Gerbang
    const traversingPortal = portalQueue.current.length > 0 || portalTransition !== "idle";

    if (isTransitioning.current) {
      waypointTimer.current += d;
      const rate = reducedMotion ? 20 : traversingPortal ? 4.8 : 3.8;
      camera.position.x = MathUtils.damp(camera.position.x, desiredPos.current.x, rate, d);
      camera.position.y = MathUtils.damp(camera.position.y, desiredPos.current.y, rate, d);
      camera.position.z = MathUtils.damp(camera.position.z, desiredPos.current.z, rate, d);

      controls.target.x = MathUtils.damp(controls.target.x, desiredTarget.current.x, rate, d);
      controls.target.y = MathUtils.damp(controls.target.y, desiredTarget.current.y, rate, d);
      controls.target.z = MathUtils.damp(controls.target.z, desiredTarget.current.z, rate, d);

      const hasMore = portalQueue.current.length > 0;
      const threshold = hasMore ? 1.4 : 0.14;
      const timedOut = waypointTimer.current > (hasMore ? 1.35 : 2.2);
      const reached =
        timedOut ||
        (camera.position.distanceTo(desiredPos.current) < threshold &&
          (hasMore || controls.target.distanceTo(desiredTarget.current) < 0.25));

      if (reached) {
        const nextWp = portalQueue.current.shift();
        waypointTimer.current = 0;
        if (nextWp) {
          desiredPos.current.copy(nextWp.pos);
          desiredTarget.current.copy(nextWp.target);
          desiredFov.current = nextWp.fov;
        } else {
          isTransitioning.current = false;
          if (portalTransition !== "idle") useMosqueSimulator.getState().setPortalTransition("idle");
        }
      }
    }

    // Pembatasan kamera saat tidak sedang meluncur melewati gerbang
    if (!traversingPortal) {
      clampForZone(camera.position, zone, false);
      if (zone === "interior") {
        controls.target.x = MathUtils.clamp(controls.target.x, -11.5, 11.5);
        controls.target.y = MathUtils.clamp(controls.target.y, 0.5, 14.0);
        controls.target.z = MathUtils.clamp(controls.target.z, -17.6, 15.5);
      } else {
        controls.target.x = MathUtils.clamp(controls.target.x, -26.0, 26.0);
        controls.target.y = MathUtils.clamp(controls.target.y, -0.2, 24.0);
        controls.target.z = MathUtils.clamp(controls.target.z, -12.0, 56.0);
      }
    }
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={cameraMode !== "fps"}
      makeDefault
      enableDamping
      dampingFactor={0.065}
      rotateSpeed={0.56}
      panSpeed={0.65}
      zoomSpeed={0.82}
      minDistance={1.6}
      maxDistance={zone === "exterior" ? 82 : 36}
      minPolarAngle={0.18}
      maxPolarAngle={zone === "exterior" ? Math.PI * 0.49 : Math.PI * 0.53}
      target={[1.0, 6.2, 21.0]}
      onStart={() => {
        isTransitioning.current = false;
        portalQueue.current = [];
        if (useMosqueSimulator.getState().portalTransition !== "idle") {
          useMosqueSimulator.getState().setPortalTransition("idle");
        }
        if (useMosqueSimulator.getState().cameraMode === "guided") {
          useMosqueSimulator.getState().setCameraMode("orbit");
        }
      }}
    />
  );
}
