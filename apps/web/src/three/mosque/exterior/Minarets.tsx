import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { LatheGeometry, MathUtils, MeshStandardMaterial, Vector2 } from "three";
import type { MosqueMaterialLibrary } from "../materials";
import type { ComputedLightingState } from "../types";

interface MinaretsProps {
  materials: MosqueMaterialLibrary;
  lighting: ComputedLightingState;
  shadows: boolean;
  tier: "high" | "medium" | "low";
}

interface MinaretPlacement {
  id: string;
  position: [number, number, number];
  scale: number;
  tallShaft: number;
}

// 4 Menara Monumental Simetris persis komposisi referensi:
// 2 menara pelataran depan (lebih besar, membingkai arkade & paviliun) + 2 menara belakang mengapit kubah utama!
const MINARET_PLACEMENTS: readonly MinaretPlacement[] = [
  { id: "fore-west", position: [-21.4, -0.6, 26.8], scale: 1.08, tallShaft: 15.2 },
  { id: "fore-east", position: [21.4, -0.6, 26.8], scale: 1.08, tallShaft: 15.2 },
  { id: "rear-west", position: [-16.6, -0.6, -5.2], scale: 0.94, tallShaft: 13.8 },
  { id: "rear-east", position: [16.6, -0.6, -5.2], scale: 0.94, tallShaft: 13.8 },
];

function cupolaProfile(r: number, h: number): Vector2[] {
  const pts: [number, number][] = [
    [1.0, 0],
    [1.06, 0.18],
    [1.0, 0.4],
    [0.78, 0.65],
    [0.44, 0.86],
    [0.14, 0.97],
    [0.0, 1.0],
  ];
  return pts.map(([x, y]) => new Vector2(x * r, y * h));
}

function SingleMinaret({
  placement,
  materials,
  cupolaGeo,
  lanternMat,
  shadows,
  detailed,
}: {
  placement: MinaretPlacement;
  materials: MosqueMaterialLibrary;
  cupolaGeo: LatheGeometry;
  lanternMat: MeshStandardMaterial;
  shadows: boolean;
  detailed: boolean;
}) {
  const s = placement.scale;
  const h1 = placement.tallShaft;
  const balcony1Y = 5.4 + h1;
  const h2 = 6.2;
  const balcony2Y = balcony1Y + 1.45 + h2;
  const pavilionY = balcony2Y + 1.15;

  return (
    <group position={placement.position} scale={[s, s, s]}>
      {/* 1. Alas Persegi Kokoh + Transisi Oktagonal */}
      <mesh position={[0, 2.2, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneWall}>
        <boxGeometry args={[4.4, 4.4, 4.4]} />
      </mesh>
      <mesh position={[0, 4.85, 0]} castShadow={shadows} material={materials.sandstoneCarved}>
        <cylinderGeometry args={[1.95, 2.55, 1.1, 8]} />
      </mesh>

      {/* 2. Batang Utama Oktagonal + Celah Jendela Lengkung Gelap */}
      <mesh position={[0, 5.4 + h1 / 2, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved}>
        <cylinderGeometry args={[1.62, 1.88, h1, 8]} />
      </mesh>
      {/* Cincin ukiran melingkar di tengah batang */}
      <mesh position={[0, 5.4 + h1 * 0.48, 0]} material={materials.sandstoneRelief}>
        <cylinderGeometry args={[1.82, 1.82, 0.72, 8]} />
      </mesh>
      {detailed &&
        [0, 1, 2, 3].map((idx) => {
          const a = (idx / 4) * Math.PI * 2;
          return (
            <mesh
              key={`slit-${idx}`}
              position={[Math.sin(a) * 1.66, 5.4 + h1 * 0.68, Math.cos(a) * 1.66]}
              rotation={[0, a, 0]}
              material={materials.windowLattice}
            >
              <boxGeometry args={[0.42, 2.8, 0.16]} />
            </mesh>
          );
        })}

      {/* 3. Balkon Pertama (Shurfa) Berundak Muqarnas + Parapet Berukir */}
      <group position={[0, balcony1Y, 0]}>
        {/* Korbel muqarnas 3 tingkat melebar */}
        <mesh position={[0, -0.35, 0]} castShadow={shadows} material={materials.sandstoneDark}>
          <cylinderGeometry args={[1.96, 1.64, 0.55, 8]} />
        </mesh>
        <mesh position={[0, 0.18, 0]} castShadow={shadows} material={materials.sandstoneCarved}>
          <cylinderGeometry args={[2.32, 1.96, 0.55, 8]} />
        </mesh>
        {/* Lantai & Parapet Balkon */}
        <mesh position={[0, 0.92, 0]} castShadow={shadows} material={materials.sandstoneRelief}>
          <cylinderGeometry args={[2.46, 2.42, 0.98, 8]} />
        </mesh>
        {/* Pita pendar lampu hangat di bawah parapet balkon saat senja/malam */}
        <mesh position={[0, 0.44, 0]} material={lanternMat}>
          <cylinderGeometry args={[2.38, 2.36, 0.14, 12]} />
        </mesh>
      </group>

      {/* 4. Batang Tingkat Kedua yang Lebih Ramping */}
      <mesh position={[0, balcony1Y + 1.45 + h2 / 2, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved}>
        <cylinderGeometry args={[1.24, 1.38, h2, 8]} />
      </mesh>

      {/* 5. Balkon Kedua Atas */}
      <group position={[0, balcony2Y, 0]}>
        <mesh position={[0, 0, 0]} castShadow={shadows} material={materials.sandstoneDark}>
          <cylinderGeometry args={[1.82, 1.3, 0.72, 8]} />
        </mesh>
        <mesh position={[0, 0.68, 0]} castShadow={shadows} material={materials.sandstoneRelief}>
          <cylinderGeometry args={[1.88, 1.85, 0.68, 8]} />
        </mesh>
        <mesh position={[0, 0.35, 0]} material={lanternMat}>
          <cylinderGeometry args={[1.84, 1.82, 0.1, 12]} />
        </mesh>
      </group>

      {/* 6. Paviliun Lentera Atas (8 Kolom Kecil + Inti Cahaya Hangat) */}
      <group position={[0, pavilionY, 0]}>
        <mesh position={[0, 1.25, 0]} material={lanternMat}>
          <cylinderGeometry args={[0.72, 0.78, 2.2, 8]} />
        </mesh>
        {detailed &&
          Array.from({ length: 8 }, (_, idx) => {
            const a = (idx / 8) * Math.PI * 2;
            return (
              <mesh key={`col-${idx}`} position={[Math.sin(a) * 1.05, 1.25, Math.cos(a) * 1.05]} material={materials.sandstoneCarved}>
                <cylinderGeometry args={[0.12, 0.14, 2.5, 6]} />
              </mesh>
            );
          })}
        {/* Kubah Kecil Menara */}
        <mesh geometry={cupolaGeo} position={[0, 2.48, 0]} castShadow={shadows} material={materials.sandstoneCarved} />
        {/* Tiang & Bulan Sabit Emas */}
        <mesh position={[0, 4.95, 0]} material={materials.brass}>
          <cylinderGeometry args={[0.035, 0.06, 0.9, 8]} />
        </mesh>
        <mesh position={[0, 5.62, 0]} rotation={[0, 0, Math.PI * 0.78]} material={materials.goldInlay}>
          <torusGeometry args={[0.26, 0.045, 8, 18, Math.PI * 1.45]} />
        </mesh>
      </group>
    </group>
  );
}

/** Sistem 4 menara masjid monumental simetris dengan detail balkon muqarnas, paviliun lentera, dan LOD adaptif. */
export function Minarets({ materials, lighting, shadows, tier }: MinaretsProps) {
  const cupolaGeo = useMemo(() => new LatheGeometry(cupolaProfile(1.22, 2.15), tier === "low" ? 14 : 24), [tier]);
  const lanternMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#ffe4b2",
        emissive: "#ffbe63",
        emissiveIntensity: 0.7,
        roughness: 0.3,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      cupolaGeo.dispose();
      lanternMat.dispose();
    };
  }, [cupolaGeo, lanternMat]);

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.1);
    const target = 0.25 + lighting.exteriorLampIntensity * 2.1;
    lanternMat.emissiveIntensity = MathUtils.damp(lanternMat.emissiveIntensity, target, 3.2, d);
  });

  return (
    <group name="exterior-minarets">
      {MINARET_PLACEMENTS.map((p) => (
        <SingleMinaret
          key={p.id}
          placement={p}
          materials={materials}
          cupolaGeo={cupolaGeo}
          lanternMat={lanternMat}
          shadows={shadows}
          detailed={tier !== "low"}
        />
      ))}
    </group>
  );
}
