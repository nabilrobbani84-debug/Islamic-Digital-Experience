import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CapsuleGeometry,
  CylinderGeometry,
  MathUtils,
  MeshStandardMaterial,
  SphereGeometry,
  type Group,
} from "three";
import { seededRandom } from "../../lib/geometry";
import type { WorshipperPoseMode } from "../types";

interface WorshipperCrowdProps {
  poseMode: WorshipperPoseMode;
  tier: "high" | "medium" | "low";
  shadows: boolean;
  animated: boolean;
}

type IndividualPose = "standing" | "ruku" | "sujud" | "sitting" | "walking";

interface WorshipperSpec {
  id: number;
  x: number;
  z: number;
  heightScale: number;
  widthScale: number;
  robeColor: string;
  lowerColor: string;
  skinColor: string;
  hatColor: string | null;
  hatStyle: "peci" | "taqiyah" | "scarf";
  ambientPose: IndividualPose;
  yawOffset: number;
  phase: number;
  walkRange?: number;
}

const ROBE_PALETTE = [
  "#e6dfd1", // krem gamis lembut
  "#d5cab8", // batu pasir hangat
  "#2f3c48", // biru abu tua tenang
  "#3e4d41", // zaitun redup
  "#5a5248", // cokelat taupe
  "#c9c1b4", // gading pucat
  "#243a33", // hijau hutan gelap
  "#4c4a46", // arang hangat
  "#d8d2c7", // putih tulang
  "#384552", // slate tenang
];

const LOWER_PALETTE = ["#242b33", "#1d312a", "#3a322a", "#2b303a", "#473c32", "#1e262e"];
const SKIN_PALETTE = ["#c69c77", "#b58662", "#d4ae8a", "#9c6f4e", "#be926e"];
const HAT_PALETTE = ["#1b1c1e", "#e8e3d8", "#2d3b34", "#c7b99e", "#3d342b"];

function buildWorshipperSpecs(count: number): WorshipperSpec[] {
  const rand = seededRandom(812);
  const specs: WorshipperSpec[] = [];

  // 1. Imam tepat di belakang mihrab (Z = -14.25, X = 0)
  specs.push({
    id: 0,
    x: 0,
    z: -14.25,
    heightScale: 1.03,
    widthScale: 1.02,
    robeColor: "#ece7dc",
    lowerColor: "#262d35",
    skinColor: "#be926e",
    hatColor: "#f0ece2",
    hatStyle: "taqiyah",
    ambientPose: "standing",
    yawOffset: 0,
    phase: 0,
  });

  // 2. Barisan shaf terstruktur di atas karpet zamrud (jarak antar shaf 1,55 m, menghadap -Z)
  const shafRows = [-11.8, -10.2, -8.6, -5.6, -4.0, -1.2, 1.8, 4.8];
  const candidateSlots: { x: number; z: number; role: IndividualPose }[] = [];

  for (let rIdx = 0; rIdx < shafRows.length; rIdx++) {
    const z = shafRows[rIdx]!;
    // Posisi natural menghindari kolom nave di X = ±7.2 dan menjaga poros tengah tetap bernapas
    const xPositions = [-5.8, -4.3, -2.9, -1.55, 1.55, 2.95, 4.4, 5.8];
    for (const x of xPositions) {
      if (rand() > 0.42) {
        const roll = rand();
        const role: IndividualPose =
          rIdx <= 1
            ? roll < 0.62
              ? "standing"
              : roll < 0.85
                ? "sitting"
                : "sujud"
            : roll < 0.45
              ? "sitting"
              : roll < 0.8
                ? "standing"
                : "sujud";
        candidateSlots.push({
          x: x + (rand() - 0.5) * 0.24,
          z: z + (rand() - 0.5) * 0.12,
          role,
        });
      }
    }
  }

  // 3. Beberapa jamaah duduk berdzikir / membaca tenang di dekat pilar
  const pillarRestSpots: [number, number][] = [
    [-6.1, -6.4],
    [6.1, -5.7],
    [-6.1, 0.3],
    [6.2, 5.7],
  ];
  for (const [px, pz] of pillarRestSpots) {
    candidateSlots.unshift({ x: px, z: pz, role: "sitting" });
  }

  // 4. Dua jamaah berjalan pelan di koridor marmer belakang menuju shaf
  if (count >= 12) {
    specs.push({
      id: 1,
      x: 9.2,
      z: 9.5,
      heightScale: 1.0,
      widthScale: 0.98,
      robeColor: "#d9d1c3",
      lowerColor: "#242c34",
      skinColor: "#c69c77",
      hatColor: "#1b1c1e",
      hatStyle: "peci",
      ambientPose: "walking",
      yawOffset: 0,
      phase: 0.4,
      walkRange: 4.5,
    });
    specs.push({
      id: 2,
      x: -9.4,
      z: 6.2,
      heightScale: 0.97,
      widthScale: 0.96,
      robeColor: "#3e4d41",
      lowerColor: "#1e262e",
      skinColor: "#b58662",
      hatColor: "#e8e3d8",
      hatStyle: "taqiyah",
      ambientPose: "walking",
      yawOffset: 0,
      phase: 2.1,
      walkRange: 4.0,
    });
  }

  let id = specs.length;
  for (const slot of candidateSlots) {
    if (specs.length >= count) break;
    // Pastikan tidak bertumpukan dengan jamaah lain (jarak minimal 0,95m)
    const tooClose = specs.some((s) => Math.hypot(s.x - slot.x, s.z - slot.z) < 0.98);
    if (tooClose) continue;

    const hatRoll = rand();
    specs.push({
      id: id++,
      x: slot.x,
      z: slot.z,
      heightScale: 0.94 + rand() * 0.13,
      widthScale: 0.92 + rand() * 0.15,
      robeColor: ROBE_PALETTE[Math.floor(rand() * ROBE_PALETTE.length)] ?? "#e6dfd1",
      lowerColor: LOWER_PALETTE[Math.floor(rand() * LOWER_PALETTE.length)] ?? "#242b33",
      skinColor: SKIN_PALETTE[Math.floor(rand() * SKIN_PALETTE.length)] ?? "#c69c77",
      hatColor: hatRoll < 0.85 ? (HAT_PALETTE[Math.floor(rand() * HAT_PALETTE.length)] ?? "#1b1c1e") : null,
      hatStyle: hatRoll < 0.48 ? "peci" : hatRoll < 0.85 ? "taqiyah" : "scarf",
      ambientPose: slot.role,
      yawOffset: slot.role === "sitting" ? (rand() - 0.5) * 0.25 : (rand() - 0.5) * 0.08,
      phase: rand() * Math.PI * 2,
    });
  }

  return specs;
}

interface SharedHumanGeos {
  head: SphereGeometry;
  peci: CylinderGeometry;
  taqiyah: SphereGeometry;
  torso: CapsuleGeometry;
  robeSkirt: CylinderGeometry;
  leg: CapsuleGeometry;
  arm: CapsuleGeometry;
  forearm: CapsuleGeometry;
  foot: CapsuleGeometry;
  dispose: () => void;
}

function createSharedHumanGeos(): SharedHumanGeos {
  const head = new SphereGeometry(0.115, 12, 10);
  const peci = new CylinderGeometry(0.112, 0.116, 0.095, 12);
  const taqiyah = new SphereGeometry(0.118, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const torso = new CapsuleGeometry(0.162, 0.42, 6, 12);
  const robeSkirt = new CylinderGeometry(0.172, 0.225, 0.86, 12);
  const leg = new CapsuleGeometry(0.068, 0.36, 4, 8);
  const arm = new CapsuleGeometry(0.05, 0.23, 4, 8);
  const forearm = new CapsuleGeometry(0.042, 0.21, 4, 8);
  const foot = new CapsuleGeometry(0.045, 0.1, 4, 6);

  return {
    head,
    peci,
    taqiyah,
    torso,
    robeSkirt,
    leg,
    arm,
    forearm,
    foot,
    dispose: () => {
      head.dispose();
      peci.dispose();
      taqiyah.dispose();
      torso.dispose();
      robeSkirt.dispose();
      leg.dispose();
      arm.dispose();
      forearm.dispose();
      foot.dispose();
    },
  };
}

interface PoseTargets {
  pelvisY: number;
  pelvisZ: number;
  torsoPitch: number;
  headPitch: number;
  skirtScaleY: number;
  skirtY: number;
  skirtPitch: number;
  leftArmPitch: number;
  rightArmPitch: number;
  leftArmRoll: number;
  rightArmRoll: number;
  forearmPitch: number;
  forearmYaw: number;
  legPitch: number;
}

function getPoseTargets(pose: IndividualPose, time: number, phase: number, animated: boolean): PoseTargets {
  const breath = animated ? Math.sin(time * 1.4 + phase) * 0.015 : 0;

  switch (pose) {
    case "standing":
      // Qiyam: berdiri tegak khusyuk, tangan bersedekap di dada/perut (tanpa celah pinggang)
      return {
        pelvisY: 0.82,
        pelvisZ: 0,
        torsoPitch: 0.03 + breath,
        headPitch: 0.14,
        skirtScaleY: 1.0,
        skirtY: -0.38,
        skirtPitch: 0,
        leftArmPitch: -0.58,
        rightArmPitch: -0.62,
        leftArmRoll: 0.1,
        rightArmRoll: -0.1,
        forearmPitch: -1.15,
        forearmYaw: 0.58,
        legPitch: 0,
      };
    case "ruku":
      // Rukuk: punggung membungkuk sejajar (~82°), tangan bertumpu di lutut
      return {
        pelvisY: 0.8,
        pelvisZ: 0.06,
        torsoPitch: -1.4 + breath * 0.5,
        headPitch: 0.18,
        skirtScaleY: 0.96,
        skirtY: -0.37,
        skirtPitch: 0.06,
        leftArmPitch: 1.25,
        rightArmPitch: 1.25,
        leftArmRoll: 0.05,
        rightArmRoll: -0.05,
        forearmPitch: -0.1,
        forearmYaw: 0.05,
        legPitch: 0,
      };
    case "sujud":
      // Sujud: bersujud penuh menghadap kiblat (-Z), kening menyentuh karpet
      return {
        pelvisY: 0.34,
        pelvisZ: 0.18,
        torsoPitch: -2.02,
        headPitch: 0.3,
        skirtScaleY: 0.44,
        skirtY: -0.15,
        skirtPitch: 1.22,
        leftArmPitch: -0.78,
        rightArmPitch: -0.78,
        leftArmRoll: 0.3,
        rightArmRoll: -0.3,
        forearmPitch: -0.85,
        forearmYaw: 0.24,
        legPitch: 1.5,
      };
    case "sitting":
      // Duduk tasyahud / dzikir tenang di atas karpet
      return {
        pelvisY: 0.28,
        pelvisZ: 0.02,
        torsoPitch: -0.03 + breath,
        headPitch: 0.14,
        skirtScaleY: 0.42,
        skirtY: -0.1,
        skirtPitch: 1.38,
        leftArmPitch: -0.36,
        rightArmPitch: -0.4,
        leftArmRoll: 0.1,
        rightArmRoll: -0.1,
        forearmPitch: -0.78,
        forearmYaw: 0.18,
        legPitch: 1.48,
      };
    case "walking": {
      const stride = animated ? Math.sin(time * 2.6 + phase) : 0;
      return {
        pelvisY: 0.83 + Math.abs(stride) * 0.02,
        pelvisZ: 0,
        torsoPitch: -0.04,
        headPitch: 0.04,
        skirtScaleY: 1.0,
        skirtY: -0.38,
        skirtPitch: 0,
        leftArmPitch: stride * 0.32,
        rightArmPitch: -stride * 0.32,
        leftArmRoll: 0.06,
        rightArmRoll: -0.06,
        forearmPitch: -0.25,
        forearmYaw: 0,
        legPitch: stride * 0.35,
      };
    }
  }
}

function WorshipperFigure({
  spec,
  poseMode,
  geos,
  shadows,
  animated,
}: {
  spec: WorshipperSpec;
  poseMode: WorshipperPoseMode;
  geos: SharedHumanGeos;
  shadows: boolean;
  animated: boolean;
}) {
  const rootRef = useRef<Group>(null);
  const pelvisRef = useRef<Group>(null);
  const torsoRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const skirtRef = useRef<Group>(null);
  const leftArmRef = useRef<Group>(null);
  const rightArmRef = useRef<Group>(null);
  const leftForearmRef = useRef<Group>(null);
  const rightForearmRef = useRef<Group>(null);

  const mats = useMemo(() => {
    const robe = new MeshStandardMaterial({ color: spec.robeColor, roughness: 0.9, metalness: 0.0 });
    const lower = new MeshStandardMaterial({ color: spec.lowerColor, roughness: 0.88, metalness: 0.0 });
    const skin = new MeshStandardMaterial({ color: spec.skinColor, roughness: 0.72, metalness: 0.0 });
    const hat = spec.hatColor ? new MeshStandardMaterial({ color: spec.hatColor, roughness: 0.85, metalness: 0.0 }) : null;
    return { robe, lower, skin, hat };
  }, [spec.robeColor, spec.lowerColor, spec.skinColor, spec.hatColor]);

  useEffect(() => {
    return () => {
      mats.robe.dispose();
      mats.lower.dispose();
      mats.skin.dispose();
      mats.hat?.dispose();
    };
  }, [mats]);

  useFrame((state, delta) => {
    const d = Math.min(delta, 0.1);
    const t = state.clock.elapsedTime;

    // Tentukan pose aktif berdasarkan mode global jamaah
    let activePose: IndividualPose = spec.ambientPose;
    if (poseMode === "qiyam") activePose = "standing";
    else if (poseMode === "ruku") activePose = "ruku";
    else if (poseMode === "sujud") activePose = "sujud";
    else if (poseMode === "tashahhud") activePose = "sitting";

    const target = getPoseTargets(activePose, t, spec.phase, animated);
    const dampSpeed = 4.2;

    if (rootRef.current) {
      let zPos = spec.z;
      let yaw = spec.yawOffset;
      if (activePose === "walking" && spec.walkRange && animated) {
        const cycle = (t * 0.48 + spec.phase) % (spec.walkRange * 2);
        const forward = cycle <= spec.walkRange;
        zPos = spec.z + (forward ? -cycle : -(spec.walkRange * 2 - cycle));
        yaw = forward ? 0 : Math.PI;
      }
      rootRef.current.position.z = MathUtils.damp(rootRef.current.position.z, zPos, 3.2, d);
      rootRef.current.rotation.y = MathUtils.damp(rootRef.current.rotation.y, yaw, 4.0, d);
    }

    if (pelvisRef.current) {
      pelvisRef.current.position.y = MathUtils.damp(pelvisRef.current.position.y, target.pelvisY, dampSpeed, d);
      pelvisRef.current.position.z = MathUtils.damp(pelvisRef.current.position.z, target.pelvisZ, dampSpeed, d);
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = MathUtils.damp(torsoRef.current.rotation.x, target.torsoPitch, dampSpeed, d);
    }
    if (headRef.current) {
      headRef.current.rotation.x = MathUtils.damp(headRef.current.rotation.x, target.headPitch, dampSpeed, d);
    }
    if (skirtRef.current) {
      skirtRef.current.scale.y = MathUtils.damp(skirtRef.current.scale.y, target.skirtScaleY, dampSpeed, d);
      skirtRef.current.position.y = MathUtils.damp(skirtRef.current.position.y, target.skirtY, dampSpeed, d);
      skirtRef.current.rotation.x = MathUtils.damp(skirtRef.current.rotation.x, target.skirtPitch, dampSpeed, d);
    }
    if (leftArmRef.current && rightArmRef.current) {
      leftArmRef.current.rotation.x = MathUtils.damp(leftArmRef.current.rotation.x, target.leftArmPitch, dampSpeed, d);
      rightArmRef.current.rotation.x = MathUtils.damp(rightArmRef.current.rotation.x, target.rightArmPitch, dampSpeed, d);
      leftArmRef.current.rotation.z = MathUtils.damp(leftArmRef.current.rotation.z, target.leftArmRoll, dampSpeed, d);
      rightArmRef.current.rotation.z = MathUtils.damp(rightArmRef.current.rotation.z, target.rightArmRoll, dampSpeed, d);
    }
    if (leftForearmRef.current && rightForearmRef.current) {
      leftForearmRef.current.rotation.x = MathUtils.damp(leftForearmRef.current.rotation.x, target.forearmPitch, dampSpeed, d);
      rightForearmRef.current.rotation.x = MathUtils.damp(rightForearmRef.current.rotation.x, target.forearmPitch, dampSpeed, d);
      leftForearmRef.current.rotation.y = MathUtils.damp(leftForearmRef.current.rotation.y, target.forearmYaw, dampSpeed, d);
      rightForearmRef.current.rotation.y = MathUtils.damp(rightForearmRef.current.rotation.y, -target.forearmYaw, dampSpeed, d);
    }
  });

  return (
    <group ref={rootRef} position={[spec.x, 0.032, spec.z]} scale={[spec.widthScale, spec.heightScale, spec.widthScale]}>
      {/* Pelvis / Pinggul */}
      <group ref={pelvisRef} position={[0, 0.82, 0]}>
        {/* Sambungan pinggang menyatu agar tidak ada celah saat berdiri maupun rukuk/duduk */}
        <mesh position={[0, 0.02, 0]} scale={[1.05, 0.85, 0.95]} material={mats.robe}>
          <sphereGeometry args={[0.165, 10, 8]} />
        </mesh>
        {/* Pakaian bawah (sarung / gamis bawah) */}
        <group ref={skirtRef} position={[0, -0.38, 0]}>
          <mesh geometry={geos.robeSkirt} castShadow={shadows} receiveShadow={shadows} material={mats.lower} />
        </group>

        {/* Torso & Lengan (berporos di pinggang untuk rukuk & sujud) */}
        <group ref={torsoRef} position={[0, 0.02, 0]}>
          <mesh geometry={geos.torso} position={[0, 0.27, 0]} castShadow={shadows} receiveShadow={shadows} material={mats.robe} />

          {/* Kepala & Peci / Kopiah */}
          <group ref={headRef} position={[0, 0.65, 0]}>
            <mesh geometry={geos.head} castShadow={shadows} material={mats.skin} />
            {mats.hat && spec.hatStyle === "peci" && <mesh geometry={geos.peci} position={[0, 0.075, 0]} material={mats.hat} />}
            {mats.hat && spec.hatStyle === "taqiyah" && <mesh geometry={geos.taqiyah} position={[0, 0.025, 0]} material={mats.hat} />}
          </group>

          {/* Lengan Kiri */}
          <group ref={leftArmRef} position={[-0.19, 0.45, 0]}>
            <mesh geometry={geos.arm} position={[0, -0.14, 0]} castShadow={shadows} material={mats.robe} />
            <group ref={leftForearmRef} position={[0, -0.28, 0]}>
              <mesh geometry={geos.forearm} position={[0, -0.12, 0]} material={mats.robe} />
              <mesh geometry={geos.foot} position={[0, -0.25, 0]} scale={[0.7, 0.7, 0.7]} material={mats.skin} />
            </group>
          </group>

          {/* Lengan Kanan */}
          <group ref={rightArmRef} position={[0.19, 0.45, 0]}>
            <mesh geometry={geos.arm} position={[0, -0.14, 0]} castShadow={shadows} material={mats.robe} />
            <group ref={rightForearmRef} position={[0, -0.28, 0]}>
              <mesh geometry={geos.forearm} position={[0, -0.12, 0]} material={mats.robe} />
              <mesh geometry={geos.foot} position={[0, -0.25, 0]} scale={[0.7, 0.7, 0.7]} material={mats.skin} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * Sistem jamaah 3D natural di dalam aula sholat:
 * - Proporsi manusia autentik, variasi busana Muslim sopan, dan tata letak shaf alami tanpa tumpang tindih,
 * - Mendukung transisi pose sholat terstruktur (Ambien, Qiyam, Rukuk, Sujud, Tasyahud),
 * - Jumlah jamaah beradaptasi otomatis menurut tier performa (High: 26, Medium: 18, Low: 10).
 */
export function WorshipperCrowd({ poseMode, tier, shadows, animated }: WorshipperCrowdProps) {
  const count = tier === "high" ? 26 : tier === "medium" ? 18 : 10;
  const geos = useMemo(() => createSharedHumanGeos(), []);
  const specs = useMemo(() => buildWorshipperSpecs(count), [count]);

  useEffect(() => () => geos.dispose(), [geos]);

  return (
    <group name="mosque-worshippers">
      {specs.map((spec) => (
        <WorshipperFigure key={spec.id} spec={spec} poseMode={poseMode} geos={geos} shadows={shadows && tier === "high"} animated={animated} />
      ))}
    </group>
  );
}
