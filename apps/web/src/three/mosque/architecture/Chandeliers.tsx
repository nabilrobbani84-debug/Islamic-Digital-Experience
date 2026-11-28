import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, MeshStandardMaterial, Object3D, type InstancedMesh, type PointLight } from "three";
import type { MosqueMaterialLibrary } from "../materials";
import type { ComputedLightingState } from "../types";

interface ChandeliersProps {
  materials: MosqueMaterialLibrary;
  lighting: ComputedLightingState;
  tier: "high" | "medium" | "low";
}

interface RingSpec {
  center: [number, number, number];
  radius: number;
  lamps: number;
  chainTopY: number;
}

const GRAND_TIERS: readonly RingSpec[] = [
  { center: [0, 6.25, 0], radius: 3.35, lamps: 20, chainTopY: 23.2 },
  { center: [0, 7.25, 0], radius: 2.15, lamps: 14, chainTopY: 23.2 },
  { center: [0, 8.15, 0], radius: 1.05, lamps: 8, chainTopY: 23.2 },
];

const BAY_CHANDELIERS: readonly RingSpec[] = [
  { center: [0, 6.85, -11.4], radius: 1.5, lamps: 10, chainTopY: 12.6 },
  { center: [0, 6.85, 11.4], radius: 1.5, lamps: 10, chainTopY: 12.6 },
  { center: [-10.5, 6.65, 0], radius: 1.25, lamps: 8, chainTopY: 12.6 },
  { center: [10.5, 6.65, 0], radius: 1.25, lamps: 8, chainTopY: 12.6 },
];

/** Lampu gantung kuningan bertingkat khas Ottoman/Andalusia dengan lentera kaca buram instanced. */
export function Chandeliers({ materials, lighting, tier }: ChandeliersProps) {
  const lampGlassMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#fff2d6",
        emissive: "#ffbe6b",
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.05,
      }),
    [],
  );

  const allRings = useMemo(() => [...GRAND_TIERS, ...BAY_CHANDELIERS], []);
  const totalLamps = useMemo(() => allRings.reduce((sum, r) => sum + r.lamps, 0), [allRings]);

  const globeRef = useRef<InstancedMesh>(null);
  const holderRef = useRef<InstancedMesh>(null);
  const centralLightRef = useRef<PointLight>(null);
  const frontLightRef = useRef<PointLight>(null);
  const rearLightRef = useRef<PointLight>(null);

  useEffect(() => {
    const dummy = new Object3D();
    let idx = 0;

    for (const ring of allRings) {
      const [cx, cy, cz] = ring.center;
      for (let i = 0; i < ring.lamps; i++) {
        const a = (i / ring.lamps) * Math.PI * 2;
        const x = cx + Math.cos(a) * ring.radius;
        const z = cz + Math.sin(a) * ring.radius;

        // Lentera kaca buram hangat
        dummy.position.set(x, cy + 0.22, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1.25, 1);
        dummy.updateMatrix();
        globeRef.current?.setMatrixAt(idx, dummy.matrix);

        // Dudukan kuningan kecil di bawah lentera
        dummy.position.set(x, cy + 0.05, z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        holderRef.current?.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }

    if (globeRef.current) globeRef.current.instanceMatrix.needsUpdate = true;
    if (holderRef.current) holderRef.current.instanceMatrix.needsUpdate = true;
  }, [allRings]);

  useEffect(() => {
    return () => lampGlassMat.dispose();
  }, [lampGlassMat]);

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.1);
    lampGlassMat.emissiveIntensity = MathUtils.damp(lampGlassMat.emissiveIntensity, lighting.chandelierGlow, 3.2, d);

    const intensity = lighting.chandelierLightIntensity;
    if (centralLightRef.current) {
      centralLightRef.current.intensity = MathUtils.damp(centralLightRef.current.intensity, intensity * 1.45, 3.0, d);
    }
    if (frontLightRef.current) {
      frontLightRef.current.intensity = MathUtils.damp(frontLightRef.current.intensity, intensity * 0.72, 3.0, d);
    }
    if (rearLightRef.current) {
      rearLightRef.current.intensity = MathUtils.damp(rearLightRef.current.intensity, intensity * 0.65, 3.0, d);
    }
  });

  return (
    <group name="mosque-chandeliers">
      {/* === LAMPU GANTUNG UTAMA 3 TINGKAT (BAWAH KUBAH AGUNG) === */}
      <group>
        {/* Batang gantung tengah dari puncak kubah (Y = 23.2 -> 5.65) */}
        <mesh position={[0, 14.45, 0]} material={materials.brass}>
          <cylinderGeometry args={[0.042, 0.052, 17.5, 10]} />
        </mesh>
        {/* Bola ornamen kuningan & finial bawah */}
        <mesh position={[0, 5.8, 0]} material={materials.brass}>
          <sphereGeometry args={[0.3, 16, 16]} />
        </mesh>
        <mesh position={[0, 5.28, 0]} material={materials.brass}>
          <coneGeometry args={[0.15, 0.52, 12]} />
        </mesh>
        <mesh position={[0, 9.1, 0]} material={materials.brass}>
          <sphereGeometry args={[0.24, 14, 14]} />
        </mesh>

        {/* 3 Cincin Kuningan Konsentris + Jeruji Penopang */}
        {GRAND_TIERS.map((tierSpec, tIdx) => (
          <group key={tIdx} position={tierSpec.center}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brass}>
              <torusGeometry args={[tierSpec.radius, 0.068, 10, 48]} />
            </mesh>
            {/* Sabuk ornamen cincin */}
            <mesh material={materials.goldInlay}>
              <cylinderGeometry args={[tierSpec.radius + 0.02, tierSpec.radius + 0.02, 0.16, 36, 1, true]} />
            </mesh>
            {/* 6 Batang suspensi miring ke poros tengah */}
            {Array.from({ length: 6 }, (_, sIdx) => {
              const a = (sIdx / 6) * Math.PI * 2;
              const rise = 2.8 - tIdx * 0.6;
              const len = Math.hypot(tierSpec.radius, rise);
              const tilt = Math.atan2(tierSpec.radius, rise);
              return (
                <group key={sIdx} rotation={[0, a, 0]}>
                  <mesh position={[tierSpec.radius * 0.5, rise * 0.5, 0]} rotation={[0, 0, tilt]} material={materials.brass}>
                    <cylinderGeometry args={[0.016, 0.016, len, 6]} />
                  </mesh>
                </group>
              );
            })}
          </group>
        ))}
      </group>

      {/* === 4 LAMPU GANTUNG TELUK (DEPAN, BELAKANG, SAYAP KIRI & KANAN) === */}
      {BAY_CHANDELIERS.map((spec, idx) => {
        const [cx, cy, cz] = spec.center;
        const rodLen = spec.chainTopY - cy + 0.2;
        return (
          <group key={`bay-ch-${idx}`} position={[cx, cy, cz]}>
            <mesh position={[0, rodLen / 2, 0]} material={materials.brass}>
              <cylinderGeometry args={[0.03, 0.035, rodLen, 8]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brass}>
              <torusGeometry args={[spec.radius, 0.055, 8, 32]} />
            </mesh>
            <mesh position={[0, -0.22, 0]} material={materials.brass}>
              <sphereGeometry args={[0.2, 12, 12]} />
            </mesh>
            {Array.from({ length: 4 }, (_, sIdx) => {
              const a = (sIdx / 4) * Math.PI * 2;
              const len = Math.hypot(spec.radius, 1.8);
              const tilt = Math.atan2(spec.radius, 1.8);
              return (
                <group key={sIdx} rotation={[0, a, 0]}>
                  <mesh position={[spec.radius * 0.5, 0.9, 0]} rotation={[0, 0, tilt]} material={materials.brass}>
                    <cylinderGeometry args={[0.014, 0.014, len, 6]} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );
      })}

      {/* Seluruh 78 Lentera Kaca & Dudukan Kuningan (hanya 2 InstancedMesh!) */}
      <instancedMesh ref={globeRef} args={[undefined, undefined, totalLamps]} material={lampGlassMat}>
        <sphereGeometry args={[0.135, 10, 10]} />
      </instancedMesh>
      <instancedMesh ref={holderRef} args={[undefined, undefined, totalLamps]} material={materials.brass}>
        <cylinderGeometry args={[0.11, 0.07, 0.1, 8]} />
      </instancedMesh>

      {/* Sumber Cahaya Hangat Lampu Gantung (aktif lembut siang, penuh saat Maghrib & Isya) */}
      <pointLight ref={centralLightRef} position={[0, 5.1, 0]} color="#ffc87a" intensity={lighting.chandelierLightIntensity * 1.45} distance={28} decay={1.7} />
      {tier !== "low" && (
        <>
          <pointLight ref={frontLightRef} position={[0, 5.8, -11.4]} color="#ffcb82" intensity={lighting.chandelierLightIntensity * 0.72} distance={22} decay={1.8} />
          <pointLight ref={rearLightRef} position={[0, 5.8, 11.4]} color="#ffcb82" intensity={lighting.chandelierLightIntensity * 0.65} distance={22} decay={1.8} />
        </>
      )}
    </group>
  );
}
