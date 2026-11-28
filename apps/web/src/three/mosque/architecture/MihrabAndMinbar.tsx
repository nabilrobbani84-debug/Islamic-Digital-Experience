import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BackSide, Color, ExtrudeGeometry, MathUtils, MeshStandardMaterial, Shape, type PointLight } from "three";
import { createArchFillShape, createArchShape } from "../../lib/geometry";
import type { MosqueMaterialLibrary } from "../materials";
import type { ComputedLightingState } from "../types";

interface MihrabAndMinbarProps {
  materials: MosqueMaterialLibrary;
  lighting: ComputedLightingState;
  shadows: boolean;
}

/** Mihrab monumental berukir di dinding kiblat + Mimbar kayu berundak + jendela clerestory atas kiblat. */
export function MihrabAndMinbar({ materials, lighting, shadows }: MihrabAndMinbarProps) {
  const mihrabLightRef = useRef<PointLight>(null);
  const qiblaGlassMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#ffefd0",
        emissive: "#ffe0a6",
        emissiveIntensity: 1.8,
        roughness: 0.25,
      }),
    [],
  );

  const geometries = useMemo(() => {
    // Bingkai luar lengkung Mihrab yang tebal dan monumental
    const outerPortal = new Shape();
    outerPortal.moveTo(-2.75, 0);
    outerPortal.lineTo(-2.75, 7.6);
    outerPortal.lineTo(2.75, 7.6);
    outerPortal.lineTo(2.75, 0);
    outerPortal.lineTo(1.55, 0);
    outerPortal.lineTo(1.55, 4.15);
    outerPortal.quadraticCurveTo(1.55, 5.75, 0, 6.25);
    outerPortal.quadraticCurveTo(-1.55, 5.75, -1.55, 4.15);
    outerPortal.lineTo(-1.55, 0);
    outerPortal.closePath();

    const mihrabPortal = new ExtrudeGeometry(outerPortal, {
      depth: 0.92,
      bevelEnabled: true,
      bevelSize: 0.045,
      bevelThickness: 0.045,
      bevelSegments: 2,
    });

    // Lengkung berundak dalam terinspirasi muqarnas (3 lapis mengecil)
    const archTier1 = new ExtrudeGeometry(createArchShape(2.85, 5.85, 0.22), { depth: 0.28, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    const archTier2 = new ExtrudeGeometry(createArchShape(2.42, 5.35, 0.18), { depth: 0.28, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    const archTier3 = new ExtrudeGeometry(createArchShape(2.0, 4.88, 0.15), { depth: 0.26, bevelEnabled: false });

    // Jendela clerestory atas dinding Kiblat (3 jendela di atas mihrab)
    const clerestoryFrame = new ExtrudeGeometry(createArchShape(1.55, 2.35, 0.18), { depth: 0.32, bevelEnabled: false });
    const clerestoryFill = new ExtrudeGeometry(createArchFillShape(1.52, 2.3), { depth: 0.04, bevelEnabled: false });

    // Gerbang kecil pintu Mimbar
    const minbarPortal = new ExtrudeGeometry(createArchShape(1.1, 1.85, 0.14), { depth: 0.18, bevelEnabled: false });

    return { mihrabPortal, archTier1, archTier2, archTier3, clerestoryFrame, clerestoryFill, minbarPortal };
  }, []);

  useEffect(() => {
    return () => {
      qiblaGlassMat.dispose();
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [qiblaGlassMat, geometries]);

  const targetGlow = useMemo(() => new Color(), []);
  useFrame((_, delta) => {
    const d = Math.min(delta, 0.1);
    targetGlow.set(lighting.windowGlowColor);
    qiblaGlassMat.color.lerp(targetGlow, 1 - Math.exp(-3.5 * d));
    qiblaGlassMat.emissive.lerp(targetGlow, 1 - Math.exp(-3.5 * d));
    qiblaGlassMat.emissiveIntensity = MathUtils.damp(qiblaGlassMat.emissiveIntensity, lighting.windowGlowIntensity * 0.95, 3.5, d);
    if (mihrabLightRef.current) {
      mihrabLightRef.current.intensity = MathUtils.damp(mihrabLightRef.current.intensity, lighting.mihrabLightIntensity, 3.0, d);
    }
  });

  const stepCount = 7;

  return (
    <group name="mihrab-and-minbar">
      {/* === MIHRAB UTAMA (Z = -17.85, X = 0) === */}
      <group position={[0, 0, -17.85]}>
        {/* Podium lantai marmer lembut di depan mihrab */}
        <mesh position={[0, 0.04, 0.85]} receiveShadow={shadows} material={materials.marbleFloor}>
          <boxGeometry args={[5.8, 0.08, 1.9]} />
        </mesh>

        {/* Portal Bingkai Batu Pasir Utama */}
        <mesh geometry={geometries.mihrabPortal} position={[0, 0, 0.02]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved} />

        {/* Bingkai Emas & Lis Atas Mihrab */}
        <mesh position={[0, 7.68, 0.5]} material={materials.sandstoneDark}>
          <boxGeometry args={[5.85, 0.28, 1.08]} />
        </mesh>
        <mesh position={[0, 7.52, 0.96]} material={materials.goldInlay}>
          <boxGeometry args={[5.5, 0.09, 0.08]} />
        </mesh>
        <mesh position={[0, 6.72, 0.96]} material={materials.goldInlay}>
          <boxGeometry args={[5.2, 0.07, 0.06]} />
        </mesh>
        {/* Pita ornamen geometris berbingkai di atas lengkung mihrab */}
        <mesh position={[0, 7.12, 0.93]} material={materials.zellijDado}>
          <boxGeometry args={[4.8, 0.64, 0.08]} />
        </mesh>
        {/* Medali emas spandrel kiri & kanan */}
        {[-2.0, 2.0].map((mx) => (
          <mesh key={`spandrel-${mx}`} position={[mx, 5.95, 0.96]} rotation={[Math.PI / 2, 0, 0]} material={materials.goldInlay}>
            <cylinderGeometry args={[0.28, 0.28, 0.06, 8]} />
          </mesh>
        ))}

        {/* 3 Lapis Lengkung Berundak Muqarnas */}
        <mesh geometry={geometries.archTier1} position={[0, 0.08, 0.62]} castShadow={shadows} material={materials.sandstoneCarved} />
        <mesh geometry={geometries.archTier2} position={[0, 0.08, 0.36]} castShadow={shadows} material={materials.sandstoneDark} />
        <mesh geometry={geometries.archTier3} position={[0, 0.08, 0.12]} material={materials.goldInlay} />

        {/* Relung Belakang Mihrab: Panel Kayu Ukir & Dado Keramik Zellij proporsi persegi */}
        <mesh position={[0, 3.2, 0.06]} receiveShadow={shadows} material={materials.woodDark}>
          <boxGeometry args={[3.1, 6.3, 0.14]} />
        </mesh>
        <mesh position={[0, 1.15, 0.14]} receiveShadow={shadows} material={materials.zellijMihrab}>
          <boxGeometry args={[2.95, 2.2, 0.06]} />
        </mesh>
        {/* Lis pemisah emas di atas dado keramik mihrab */}
        <mesh position={[0, 2.28, 0.18]} material={materials.goldInlay}>
          <boxGeometry args={[3.0, 0.08, 0.06]} />
        </mesh>
        {/* Kubah Cekung (Recessed Semi-Dome Hood) bagian atas relung Mihrab dengan rusuk emas */}
        <group position={[0, 4.35, 0.62]} rotation={[0, Math.PI, 0]}>
          <mesh>
            <sphereGeometry args={[1.38, 24, 14, 0, Math.PI, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color="#dfd0b5" roughness={0.82} metalness={0.04} side={BackSide} />
          </mesh>
          {/* Rusuk radial kerang (scalloped muqarnas ribs) di dalam kubah cekung */}
          {Array.from({ length: 7 }, (_, i) => {
            const a = ((i + 1) / 8) * Math.PI;
            return (
              <group key={i} rotation={[0, a, 0]}>
                <mesh material={materials.goldInlay}>
                  <torusGeometry args={[1.33, 0.028, 6, 16, Math.PI * 0.5]} />
                </mesh>
              </group>
            );
          })}
        </group>

        {/* Dua Kolom Marmer Pengapit Relung Mihrab */}
        {[-1.56, 1.56].map((cx) => (
          <group key={`mcol-${cx}`} position={[cx, 0, 0.86]}>
            <mesh position={[0, 0.25, 0]} material={materials.sandstoneDark}>
              <boxGeometry args={[0.42, 0.5, 0.42]} />
            </mesh>
            <mesh position={[0, 2.35, 0]} castShadow={shadows} material={materials.marbleColumn}>
              <cylinderGeometry args={[0.14, 0.16, 3.75, 16]} />
            </mesh>
            <mesh position={[0, 4.32, 0]} material={materials.brass}>
              <cylinderGeometry args={[0.24, 0.14, 0.26, 8]} />
            </mesh>
          </group>
        ))}

        {/* Lentera Gantung Kecil di dalam Relung Mihrab */}
        <mesh position={[0, 4.65, 0.55]} material={materials.brass}>
          <cylinderGeometry args={[0.015, 0.015, 1.5, 6]} />
        </mesh>
        <mesh position={[0, 3.82, 0.55]}>
          <sphereGeometry args={[0.17, 14, 14]} />
          <meshStandardMaterial color="#ffe5ad" emissive="#ffb957" emissiveIntensity={Math.max(0.8, lighting.chandelierGlow * 1.1)} roughness={0.2} />
        </mesh>

        {/* Pencahayaan Hangat Tersembunyi di dalam Mihrab */}
        <pointLight ref={mihrabLightRef} position={[0, 3.6, 0.78]} color="#ffcb80" intensity={lighting.mihrabLightIntensity} distance={10} decay={2} />
      </group>

      {/* === MIMBAR KAYU BERUKIR (di kanan Mihrab: X = +4.25, Z = -15.3) === */}
      <group position={[4.25, 0, -15.5]}>
        {/* Basis struktur kayu samping */}
        {[-0.68, 0.68].map((sx) => (
          <mesh key={`mside-${sx}`} position={[sx, 1.15, -0.35]} castShadow={shadows} receiveShadow={shadows} material={materials.wood}>
            <boxGeometry args={[0.12, 2.3, 3.5]} />
          </mesh>
        ))}

        {/* Panel ukiran geometris gelap di sisi mimbar */}
        {[-0.75, 0.75].map((sx) => (
          <mesh key={`mpanel-${sx}`} position={[sx, 1.0, -0.45]} material={materials.woodDark}>
            <boxGeometry args={[0.04, 1.45, 2.6]} />
          </mesh>
        ))}

        {/* 7 Anak Tangga menuju podium khatib (menghadap +Z) */}
        {Array.from({ length: stepCount }, (_, i) => {
          const h = (i + 1) * 0.28;
          const z = 1.2 - i * 0.36;
          return (
            <group key={`step-${i}`} position={[0, h / 2, z]}>
              <mesh castShadow={shadows} receiveShadow={shadows} material={materials.wood}>
                <boxGeometry args={[1.26, h, 0.38]} />
              </mesh>
              {/* Hamparan karpet zamrud tipis di atas pijakan tangga */}
              <mesh position={[0, h / 2 + 0.015, 0]} material={materials.carpet}>
                <boxGeometry args={[1.05, 0.025, 0.34]} />
              </mesh>
            </group>
          );
        })}

        {/* Podium Atas Khatib + Kanopi Oktagonal Berujung Kuningan */}
        <group position={[0, 2.1, -1.42]}>
          <mesh castShadow={shadows} receiveShadow={shadows} material={materials.wood}>
            <boxGeometry args={[1.48, 0.22, 1.28]} />
          </mesh>
          {/* 4 Tiang Kanopi */}
          {[
            [-0.62, -0.52],
            [0.62, -0.52],
            [-0.62, 0.52],
            [0.62, 0.52],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, 1.25, pz]} castShadow={shadows} material={materials.woodDark}>
              <cylinderGeometry args={[0.055, 0.065, 2.35, 10]} />
            </mesh>
          ))}
          {/* Kubah / Atap Kerucut Oktagonal Kanopi */}
          <mesh position={[0, 2.65, 0]} castShadow={shadows} material={materials.wood}>
            <coneGeometry args={[0.98, 1.05, 8]} />
          </mesh>
          <mesh position={[0, 2.15, 0]} material={materials.goldInlay}>
            <boxGeometry args={[1.52, 0.12, 1.32]} />
          </mesh>
          {/* Finial Kuningan Puncak Mimbar */}
          <mesh position={[0, 3.35, 0]} material={materials.brass}>
            <cylinderGeometry args={[0.02, 0.04, 0.48, 8]} />
          </mesh>
          <mesh position={[0, 3.64, 0]} material={materials.brass}>
            <sphereGeometry args={[0.08, 10, 10]} />
          </mesh>
        </group>

        {/* Gerbang Masuk Tangga Mimbar di bagian depan */}
        <group position={[0, 0, 1.46]}>
          <mesh geometry={geometries.minbarPortal} castShadow={shadows} material={materials.woodDark} />
          <mesh position={[0, 2.1, 0.09]} material={materials.goldInlay}>
            <boxGeometry args={[1.42, 0.14, 0.22]} />
          </mesh>
        </group>
      </group>

      {/* === 3 JENDELA CLERESTORY DI ATAS MIHRAB === */}
      {[-4.2, 0, 4.2].map((x) => (
        <group key={`qibla-clere-${x}`} position={[x, 8.95, -17.85]}>
          <mesh geometry={geometries.clerestoryFrame} material={materials.sandstoneCarved} />
          <mesh geometry={geometries.clerestoryFill} position={[0, 0, 0.04]} material={qiblaGlassMat} />
        </group>
      ))}

      {/* === DUA RELUNG ARSITEKTURAL SIMETRIS MENGAPIT MIHRAB === */}
      {[-9.8, 9.8].map((x) => (
        <group key={`qibla-alcove-${x}`} position={[x, 2.25, -17.86]}>
          <mesh geometry={geometries.clerestoryFrame} scale={[1.45, 2.15, 1.1]} material={materials.sandstoneCarved} />
          <mesh geometry={geometries.clerestoryFill} position={[0, 0, 0.05]} scale={[1.42, 2.1, 1]} material={qiblaGlassMat} />
        </group>
      ))}
    </group>
  );
}
