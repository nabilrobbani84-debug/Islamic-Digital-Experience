import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshStandardMaterial, Object3D, type Group, type InstancedMesh } from "three";
import { seededRandom } from "../../lib/geometry";
import type { MosqueMaterialLibrary } from "../materials";

interface ExteriorLandscapeProps {
  materials: MosqueMaterialLibrary;
  shadows: boolean;
  tier: "high" | "medium" | "low";
  animated: boolean;
}

interface OliveSpec {
  pos: [number, number, number];
  scale: number;
  rotY: number;
  planterSize: number;
}

interface PalmSpec {
  pos: [number, number, number];
  height: number;
  leanX: number;
  leanZ: number;
  rotY: number;
}

const OLIVE_SPECS: readonly OliveSpec[] = [
  { pos: [-16.6, -0.6, 50.2], scale: 1.05, rotY: 0.4, planterSize: 3.1 },
  { pos: [-11.8, -0.6, 37.0], scale: 1.0, rotY: 1.7, planterSize: 2.9 },
  { pos: [-8.2, -0.6, 29.4], scale: 0.92, rotY: 3.1, planterSize: 2.8 },
  { pos: [-14.2, -0.6, 24.4], scale: 0.88, rotY: 4.5, planterSize: 2.6 },
  { pos: [21.6, -0.6, 48.2], scale: 1.12, rotY: 2.3, planterSize: 3.2 },
  { pos: [22.8, -0.6, 36.2], scale: 0.96, rotY: 5.1, planterSize: 2.9 },
];

const PALM_SPECS: readonly PalmSpec[] = [
  { pos: [24.8, -0.6, 30.8], height: 9.8, leanX: -0.05, leanZ: 0.04, rotY: 0.3 },
  { pos: [26.4, -0.6, 41.5], height: 11.4, leanX: -0.04, leanZ: -0.03, rotY: 1.9 },
  { pos: [25.6, -0.6, 53.5], height: 10.2, leanX: -0.06, leanZ: 0.05, rotY: 3.6 },
  { pos: [22.2, -0.6, 19.6], height: 9.2, leanX: 0.04, leanZ: 0.05, rotY: 2.4 },
  { pos: [-15.2, -0.6, 21.8], height: 8.6, leanX: 0.03, leanZ: 0.04, rotY: 4.1 },
  { pos: [-26.2, -0.6, 16.5], height: 11.0, leanX: 0.05, leanZ: -0.03, rotY: 0.9 },
];

function PalmTree({
  spec,
  barkMat,
  frondMat,
  shadows,
  frondCount,
  animated,
  phase,
}: {
  spec: PalmSpec;
  barkMat: MeshStandardMaterial;
  frondMat: MeshStandardMaterial;
  shadows: boolean;
  frondCount: number;
  animated: boolean;
  phase: number;
}) {
  const crownRef = useRef<Group>(null);
  const segs = 5;
  const segH = spec.height / segs;

  useFrame((state) => {
    if (!animated || !crownRef.current) return;
    const t = state.clock.elapsedTime;
    crownRef.current.rotation.z = Math.sin(t * 0.9 + phase) * 0.025;
    crownRef.current.rotation.x = Math.cos(t * 0.7 + phase) * 0.02;
  });

  return (
    <group position={spec.pos} rotation={[0, spec.rotY, 0]}>
      {/* Batang kurma beruas melengkung alami */}
      {Array.from({ length: segs }, (_, i) => {
        const y = i * segH + segH * 0.5;
        const dx = spec.leanX * i * i * 0.6;
        const dz = spec.leanZ * i * i * 0.6;
        const rBot = 0.36 - i * 0.035;
        const rTop = 0.32 - i * 0.035;
        return (
          <mesh key={i} position={[dx, y, dz]} castShadow={shadows} material={barkMat}>
            <cylinderGeometry args={[rTop, rBot, segH + 0.08, 7]} />
          </mesh>
        );
      })}

      {/* Tajuk Pelepah Kurma Melengkung Halus & Meruncing */}
      <group
        ref={crownRef}
        position={[spec.leanX * segs * segs * 0.55, spec.height, spec.leanZ * segs * segs * 0.55]}
      >
        {Array.from({ length: frondCount }, (_, i) => {
          const a = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.14;
          const tierPitch = i % 3 === 0 ? 0.25 : i % 3 === 1 ? 0.58 : 0.9;
          return (
            <group key={i} rotation={[0, a, 0]}>
              <group rotation={[tierPitch, 0, 0]}>
                {/* Pelepah pangkal meruncing */}
                <mesh position={[0, 0.28, 1.15]} rotation={[0.12, 0, 0]} castShadow={shadows} material={frondMat}>
                  <coneGeometry args={[0.36, 2.3, 4]} />
                </mesh>
                {/* Helai tengah melengkung */}
                <mesh position={[0, 0.15, 2.35]} rotation={[1.85, 0, 0]} castShadow={shadows} material={frondMat}>
                  <coneGeometry args={[0.32, 2.1, 4]} />
                </mesh>
                {/* Ujung pelepah menjuntai lembut */}
                <mesh position={[0, -0.45, 3.65]} rotation={[2.35, 0, 0]} material={frondMat}>
                  <coneGeometry args={[0.2, 1.6, 4]} />
                </mesh>
              </group>
            </group>
          );
        })}
      </group>
    </group>
  );
}

/**
 * Lanskap alami kompleks masjid:
 * - 6 pohon zaitun teduh dalam pot batu travertine bersemak rendah (foliage instanced),
 * - 6 pohon kurma tinggi berpelepah melengkung lembut di tepi taman Timur & Barat,
 * - Hamparan rumput taman muted sage di sisi luar pelataran.
 */
export function ExteriorLandscape({ materials, shadows, tier, animated }: ExteriorLandscapeProps) {
  const foliageMats = useMemo(() => {
    const bark = new MeshStandardMaterial({ color: "#5c4d3e", roughness: 0.94, metalness: 0.0 });
    const soil = new MeshStandardMaterial({ color: "#3d342b", roughness: 0.98, metalness: 0.0 });
    const oliveDark = new MeshStandardMaterial({ color: "#3f4f38", roughness: 0.88, metalness: 0.0 });
    const oliveLight = new MeshStandardMaterial({ color: "#55684a", roughness: 0.86, metalness: 0.0 });
    const palmFrond = new MeshStandardMaterial({ color: "#3b5234", roughness: 0.82, metalness: 0.0 });
    const grass = new MeshStandardMaterial({ color: "#4b593c", roughness: 0.95, metalness: 0.0 });
    return { bark, soil, oliveDark, oliveLight, palmFrond, grass };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(foliageMats).forEach((m) => m.dispose());
    };
  }, [foliageMats]);

  const clustersPerTree = tier === "high" ? 34 : tier === "medium" ? 22 : 12;
  const totalDark = OLIVE_SPECS.length * Math.ceil(clustersPerTree * 0.55);
  const totalLight = OLIVE_SPECS.length * Math.floor(clustersPerTree * 0.45);
  const totalShrubs = OLIVE_SPECS.length * 6;

  const darkCanopyRef = useRef<InstancedMesh>(null);
  const lightCanopyRef = useRef<InstancedMesh>(null);
  const shrubRef = useRef<InstancedMesh>(null);

  useEffect(() => {
    const rand = seededRandom(409);
    const dummy = new Object3D();
    let dIdx = 0;
    let lIdx = 0;
    let sIdx = 0;

    for (const tree of OLIVE_SPECS) {
      const [tx, ty, tz] = tree.pos;
      const sc = tree.scale;
      const baseTopY = ty + 0.52;

      // Rumpun daun zaitun halus berlapis (34 rumpun kecil organik — jauh lebih natural dan lapang!)
      for (let i = 0; i < clustersPerTree; i++) {
        const a = rand() * Math.PI * 2;
        const r = (0.2 + Math.pow(rand(), 0.72) * 1.65) * sc;
        const y = baseTopY + (2.05 + rand() * 1.95) * sc;
        const sx = (0.34 + rand() * 0.34) * sc;
        const sy = (0.26 + rand() * 0.24) * sc;
        const sz = (0.34 + rand() * 0.34) * sc;

        dummy.position.set(tx + Math.cos(a) * r, y, tz + Math.sin(a) * r);
        dummy.rotation.set(rand() * 0.8, rand() * Math.PI, rand() * 0.8);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();

        if (i < Math.ceil(clustersPerTree * 0.55)) {
          darkCanopyRef.current?.setMatrixAt(dIdx++, dummy.matrix);
        } else {
          lightCanopyRef.current?.setMatrixAt(lIdx++, dummy.matrix);
        }
      }

      // Semak hijau rendah mengelilingi pangkal batang di dalam planter batu
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * Math.PI * 2 + rand() * 0.4;
        const r = tree.planterSize * 0.32;
        dummy.position.set(tx + Math.cos(a) * r, baseTopY + 0.14, tz + Math.sin(a) * r);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.set(0.42 + rand() * 0.2, 0.22 + rand() * 0.12, 0.42 + rand() * 0.2);
        dummy.updateMatrix();
        shrubRef.current?.setMatrixAt(sIdx++, dummy.matrix);
      }
    }

    for (const m of [darkCanopyRef.current, lightCanopyRef.current, shrubRef.current]) {
      if (m) m.instanceMatrix.needsUpdate = true;
    }
  }, [clustersPerTree]);

  const frondCount = tier === "high" ? 14 : tier === "medium" ? 10 : 7;

  return (
    <group name="exterior-landscape">
      {/* Hamparan Taman Hijau Halus di Luar Batas Dinding Timur & Barat */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[37.0, -0.68, 36.0]} receiveShadow={shadows} material={foliageMats.grass}>
        <planeGeometry args={[20, 74]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-37.0, -0.68, 36.0]} receiveShadow={shadows} material={foliageMats.grass}>
        <planeGeometry args={[20, 74]} />
      </mesh>

      {/* Planter Batu Travertine + Batang Bercabang Pohon Zaitun */}
      {OLIVE_SPECS.map((tree, idx) => (
        <group key={`olive-${idx}`} position={tree.pos} rotation={[0, tree.rotY, 0]}>
          {/* Kotak Planter Batu */}
          <mesh position={[0, 0.24, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved}>
            <boxGeometry args={[tree.planterSize, 0.48, tree.planterSize]} />
          </mesh>
          <mesh position={[0, 0.5, 0]} material={materials.sandstoneDark}>
            <boxGeometry args={[tree.planterSize + 0.14, 0.08, tree.planterSize + 0.14]} />
          </mesh>
          <mesh position={[0, 0.49, 0]} material={foliageMats.soil}>
            <boxGeometry args={[tree.planterSize - 0.28, 0.06, tree.planterSize - 0.28]} />
          </mesh>
          {/* Batang Utama + 3 Cabang Miring Alami */}
          <mesh position={[0, 1.35 * tree.scale, 0]} castShadow={shadows} material={foliageMats.bark}>
            <cylinderGeometry args={[0.16 * tree.scale, 0.26 * tree.scale, 1.85 * tree.scale, 7]} />
          </mesh>
          {[
            [0.35, 2.2, 0.25, 0.4, -0.45],
            [-0.38, 2.25, 0.2, 0.35, 0.48],
            [0.05, 2.3, -0.38, -0.46, 0.12],
          ].map(([bx, by, bz, rx, rz], bIdx) => (
            <mesh key={bIdx} position={[bx! * tree.scale, by! * tree.scale, bz! * tree.scale]} rotation={[rx!, 0, rz!]} castShadow={shadows} material={foliageMats.bark}>
              <cylinderGeometry args={[0.08 * tree.scale, 0.14 * tree.scale, 1.25 * tree.scale, 6]} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Seluruh Tajuk Pohon Zaitun & Semak dalam 3 InstancedMesh (ultra hemat draw call!) */}
      <instancedMesh ref={darkCanopyRef} args={[undefined, undefined, totalDark]} castShadow={shadows} receiveShadow={shadows} material={foliageMats.oliveDark}>
        <icosahedronGeometry args={[1, 1]} />
      </instancedMesh>
      <instancedMesh ref={lightCanopyRef} args={[undefined, undefined, totalLight]} castShadow={shadows} receiveShadow={shadows} material={foliageMats.oliveLight}>
        <icosahedronGeometry args={[1, 1]} />
      </instancedMesh>
      <instancedMesh ref={shrubRef} args={[undefined, undefined, totalShrubs]} receiveShadow={shadows} material={foliageMats.oliveDark}>
        <icosahedronGeometry args={[1, 0]} />
      </instancedMesh>

      {/* 6 Pohon Kurma Anggun di Tepi Taman Timur & Barat */}
      {PALM_SPECS.map((palm, idx) => (
        <PalmTree
          key={`palm-${idx}`}
          spec={palm}
          barkMat={foliageMats.bark}
          frondMat={foliageMats.palmFrond}
          shadows={shadows}
          frondCount={frondCount}
          animated={animated}
          phase={idx * 1.1}
        />
      ))}
    </group>
  );
}
