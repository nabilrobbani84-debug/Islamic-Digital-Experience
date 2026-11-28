import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CapsuleGeometry, CylinderGeometry, MathUtils, MeshStandardMaterial, SphereGeometry, type Group } from "three";

interface OutdoorCrowdProps {
  tier: "high" | "medium" | "low";
  shadows: boolean;
  animated: boolean;
}

interface OutdoorVisitor {
  id: number;
  start: [number, number];
  end: [number, number];
  speed: number;
  phase: number;
  heightScale: number;
  robeColor: string;
  lowerColor: string;
  skinColor: string;
  headwearColor: string;
  style: "thobe" | "abaya" | "child";
  stationary?: boolean;
  facingYaw?: number;
}

/**
 * Pengunjung pelataran dengan jalur bebas halangan (menghindari kolam X ∈ [-5.8, 5.8], Z ∈ [28.5, 54.0]
 * dan kotak planter pohon zaitun), termasuk keluarga, pasangan, dan pejalan kaki menuju gerbang masjid.
 */
const OUTDOOR_VISITORS: readonly OutdoorVisitor[] = [
  // Ayah & anak berjalan tenang di sisi kanan kolam refleksi (seperti gambar referensi!)
  { id: 0, start: [8.4, 48.0], end: [7.6, 31.5], speed: 0.72, phase: 0.15, heightScale: 1.02, robeColor: "#ebe4d6", lowerColor: "#262b33", skinColor: "#b88964", headwearColor: "#1a1b1d", style: "thobe" },
  { id: 1, start: [7.55, 48.1], end: [6.75, 31.6], speed: 0.72, phase: 0.15, heightScale: 0.64, robeColor: "#536e51", lowerColor: "#2e353d", skinColor: "#be926e", headwearColor: "#2b2926", style: "child" },
  // Pasangan berjalan santai di sisi kiri kolam menuju gerbang utama
  { id: 2, start: [-8.8, 46.5], end: [-7.2, 34.5], speed: 0.65, phase: 0.4, heightScale: 1.0, robeColor: "#cfc4b2", lowerColor: "#463d34", skinColor: "#c29470", headwearColor: "#ece7dc", style: "thobe" },
  { id: 3, start: [-7.9, 46.8], end: [-6.3, 34.8], speed: 0.65, phase: 0.4, heightScale: 0.96, robeColor: "#d9d1c5", lowerColor: "#333942", skinColor: "#b88964", headwearColor: "#e6e1d7", style: "thobe" },
  // Dua muslimah berjalan sopan di pelataran kiri
  { id: 4, start: [-6.6, 40.5], end: [-6.2, 26.5], speed: 0.62, phase: 0.72, heightScale: 0.92, robeColor: "#232830", lowerColor: "#1b1f26", skinColor: "#c69c77", headwearColor: "#2a2d34", style: "abaya" },
  { id: 5, start: [-7.4, 40.9], end: [-7.0, 26.9], speed: 0.62, phase: 0.72, heightScale: 0.91, robeColor: "#5c4c43", lowerColor: "#262426", skinColor: "#be926e", headwearColor: "#c7b6a4", style: "abaya" },
  // Dua jamaah berdiri berbincang tenang di kanan depan
  { id: 6, start: [13.2, 53.2], end: [13.2, 53.2], speed: 0, phase: 0, heightScale: 1.01, robeColor: "#c7bba6", lowerColor: "#3d362e", skinColor: "#b58662", headwearColor: "#ece7dc", style: "thobe", stationary: true, facingYaw: 2.85 },
  { id: 7, start: [14.3, 53.0], end: [14.3, 53.0], speed: 0, phase: 1.4, heightScale: 0.99, robeColor: "#333c47", lowerColor: "#20262e", skinColor: "#c69c77", headwearColor: "#1a1b1d", style: "thobe", stationary: true, facingYaw: -2.9 },
  // Pengunjung berjalan menyusuri serambi Arkade Barat
  { id: 8, start: [-17.8, 31.0], end: [-17.8, 45.5], speed: 0.68, phase: 0.25, heightScale: 0.98, robeColor: "#e2dacb", lowerColor: "#2e363f", skinColor: "#be926e", headwearColor: "#e8e3d8", style: "thobe" },
  { id: 9, start: [-14.8, 42.0], end: [-13.5, 29.0], speed: 0.6, phase: 0.85, heightScale: 0.94, robeColor: "#3f4c41", lowerColor: "#262c28", skinColor: "#b58662", headwearColor: "#1b1c1e", style: "thobe" },
  // Jamaah mendekati tangga Gerbang Utama Pishtaq
  { id: 10, start: [-2.4, 27.6], end: [-1.1, 22.8], speed: 0.55, phase: 0.1, heightScale: 1.0, robeColor: "#424a54", lowerColor: "#232830", skinColor: "#c29470", headwearColor: "#1b1c1e", style: "thobe" },
  { id: 11, start: [2.6, 27.2], end: [1.3, 22.8], speed: 0.55, phase: 0.55, heightScale: 0.96, robeColor: "#d9d0c1", lowerColor: "#33363b", skinColor: "#b58662", headwearColor: "#eae5da", style: "thobe" },
  // Pengunjung di depan tangga Paviliun Timur
  { id: 12, start: [10.6, 35.5], end: [13.2, 29.5], speed: 0.58, phase: 0.32, heightScale: 0.92, robeColor: "#222730", lowerColor: "#1a1e24", skinColor: "#c69c77", headwearColor: "#9c8d7d", style: "abaya" },
  { id: 13, start: [15.4, 34.0], end: [18.4, 44.0], speed: 0.64, phase: 0.62, heightScale: 0.99, robeColor: "#cfc6b8", lowerColor: "#2a3038", skinColor: "#be926e", headwearColor: "#ece7dc", style: "thobe" },
  // Pengunjung tenang berdiri memandangi gerbang utama
  { id: 14, start: [1.8, 25.5], end: [1.8, 25.5], speed: 0, phase: 0.9, heightScale: 0.97, robeColor: "#4b463e", lowerColor: "#282624", skinColor: "#b58662", headwearColor: "#e6e1d7", style: "thobe", stationary: true, facingYaw: 0.08 },
  { id: 15, start: [-4.2, 27.0], end: [-4.2, 27.0], speed: 0, phase: 2.1, heightScale: 0.98, robeColor: "#dfd8cb", lowerColor: "#262d36", skinColor: "#c29470", headwearColor: "#1b1c1e", style: "thobe", stationary: true, facingYaw: -0.18 },
];

interface OutdoorHumanGeos {
  head: SphereGeometry;
  hat: SphereGeometry;
  torso: CapsuleGeometry;
  skirt: CylinderGeometry;
  arm: CapsuleGeometry;
  waist: SphereGeometry;
  dispose: () => void;
}

function createOutdoorHumanGeos(): OutdoorHumanGeos {
  const head = new SphereGeometry(0.112, 10, 8);
  const hat = new SphereGeometry(0.118, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const torso = new CapsuleGeometry(0.155, 0.4, 5, 10);
  const skirt = new CylinderGeometry(0.165, 0.22, 0.84, 10);
  const arm = new CapsuleGeometry(0.045, 0.34, 4, 8);
  const waist = new SphereGeometry(0.16, 8, 6);
  return {
    head,
    hat,
    torso,
    skirt,
    arm,
    waist,
    dispose: () => {
      head.dispose();
      hat.dispose();
      torso.dispose();
      skirt.dispose();
      arm.dispose();
      waist.dispose();
    },
  };
}

function VisitorFigure({
  v,
  geos,
  shadows,
  animated,
}: {
  v: OutdoorVisitor;
  geos: OutdoorHumanGeos;
  shadows: boolean;
  animated: boolean;
}) {
  const rootRef = useRef<Group>(null);
  const leftArmRef = useRef<Group>(null);
  const rightArmRef = useRef<Group>(null);

  const mats = useMemo(() => {
    const robe = new MeshStandardMaterial({ color: v.robeColor, roughness: 0.9, metalness: 0.0 });
    const lower = new MeshStandardMaterial({ color: v.lowerColor, roughness: 0.88, metalness: 0.0 });
    const skin = new MeshStandardMaterial({ color: v.skinColor, roughness: 0.72, metalness: 0.0 });
    const head = new MeshStandardMaterial({ color: v.headwearColor, roughness: 0.86, metalness: 0.0 });
    return { robe, lower, skin, head };
  }, [v.robeColor, v.lowerColor, v.skinColor, v.headwearColor]);

  useEffect(() => {
    return () => {
      mats.robe.dispose();
      mats.lower.dispose();
      mats.skin.dispose();
      mats.head.dispose();
    };
  }, [mats]);

  const pathLen = Math.max(0.01, Math.hypot(v.end[0] - v.start[0], v.end[1] - v.start[1]));

  useFrame((state) => {
    if (!rootRef.current) return;
    if (v.stationary || v.speed <= 0) {
      rootRef.current.position.set(v.start[0], -0.6, v.start[1]);
      rootRef.current.rotation.y = v.facingYaw ?? 0;
      return;
    }

    const t = animated ? state.clock.elapsedTime : 0;
    const cycle = ((t * v.speed) / pathLen + v.phase) % 2;
    const forward = cycle <= 1;
    const p = forward ? cycle : 2 - cycle;

    const x = MathUtils.lerp(v.start[0], v.end[0], p);
    const z = MathUtils.lerp(v.start[1], v.end[1], p);
    const dx = (v.end[0] - v.start[0]) * (forward ? 1 : -1);
    const dz = (v.end[1] - v.start[1]) * (forward ? 1 : -1);
    const yaw = Math.atan2(-dx, -dz);

    const stride = animated ? Math.sin(t * 4.4 + v.phase * 10) : 0;
    rootRef.current.position.set(x, -0.6 + Math.abs(stride) * 0.02, z);
    rootRef.current.rotation.y = yaw;

    if (leftArmRef.current && rightArmRef.current) {
      leftArmRef.current.rotation.x = stride * 0.34;
      rightArmRef.current.rotation.x = -stride * 0.34;
    }
  });

  return (
    <group ref={rootRef} position={[v.start[0], -0.6, v.start[1]]} scale={[v.heightScale, v.heightScale, v.heightScale]}>
      {/* Pakaian bawah & pinggang menyatu (zero gap!) */}
      <mesh geometry={geos.skirt} position={[0, 0.43, 0]} castShadow={shadows} receiveShadow={shadows} material={mats.lower} />
      <mesh geometry={geos.waist} position={[0, 0.84, 0]} scale={[1.04, 0.82, 0.94]} material={mats.robe} />
      {/* Torso */}
      <mesh geometry={geos.torso} position={[0, 1.11, 0]} castShadow={shadows} receiveShadow={shadows} material={mats.robe} />
      {/* Kepala + Peci/Hijab */}
      <group position={[0, 1.49, 0]}>
        <mesh geometry={geos.head} castShadow={shadows} material={mats.skin} />
        <mesh geometry={geos.hat} position={[0, v.style === "abaya" ? 0.01 : 0.03, 0]} scale={v.style === "abaya" ? [1.14, 1.35, 1.18] : [1, 1, 1]} material={mats.head} />
      </group>
      {/* Lengan Kiri & Kanan */}
      <group ref={leftArmRef} position={[-0.19, 1.29, 0]}>
        <mesh geometry={geos.arm} position={[0, -0.2, 0]} castShadow={shadows} material={mats.robe} />
      </group>
      <group ref={rightArmRef} position={[0.19, 1.29, 0]}>
        <mesh geometry={geos.arm} position={[0, -0.2, 0]} castShadow={shadows} material={mats.robe} />
      </group>
    </group>
  );
}

/** Sistem pengunjung pelataran masjid yang berjalan tenang, masuk menuju gerbang, dan menikmati pelataran. */
export function OutdoorCrowd({ tier, shadows, animated }: OutdoorCrowdProps) {
  const count = tier === "high" ? OUTDOOR_VISITORS.length : tier === "medium" ? 11 : 6;
  const geos = useMemo(() => createOutdoorHumanGeos(), []);
  const activeVisitors = useMemo(() => OUTDOOR_VISITORS.slice(0, count), [count]);

  useEffect(() => () => geos.dispose(), [geos]);

  return (
    <group name="outdoor-courtyard-crowd">
      {activeVisitors.map((v) => (
        <VisitorFigure key={v.id} v={v} geos={geos} shadows={shadows} animated={animated} />
      ))}
    </group>
  );
}
