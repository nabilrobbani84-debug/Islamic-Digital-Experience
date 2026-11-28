import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  MathUtils,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  type Group,
} from "three";
import { createArchFillShape, createArchShape } from "../../lib/geometry";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import type { MosqueMaterialLibrary } from "../materials";
import type { ComputedLightingState } from "../types";

interface MosqueShellProps {
  materials: MosqueMaterialLibrary;
  lighting: ComputedLightingState;
  shadows: boolean;
  segments: number;
}

const DRUM_WINDOWS = 16;

/** Dinding luar, lantai marmer + karpet shaf zamrud, dada zellij, langit-langit kofer, gerbang pintu utama, dan kubah agung berusuk. */
export function MosqueShell({ materials, lighting, shadows, segments }: MosqueShellProps) {
  const domeSeg = Math.max(24, segments);
  const drumGlassMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#fff5de",
        emissive: "#ffe9c2",
        emissiveIntensity: 1.8,
        roughness: 0.25,
      }),
    [],
  );
  const leftDoorPivot = useRef<Group>(null);
  const rightDoorPivot = useRef<Group>(null);
  const doorsOpen = useMosqueSimulator((s) => s.doorsOpen);

  const geometries = useMemo(() => {
    // Kubah utama hemisfer bagian dalam
    const domeGeo = new SphereGeometry(6.85, domeSeg, Math.floor(domeSeg / 2), 0, Math.PI * 2, 0, Math.PI * 0.52);
    // Drum kubah berlubang (silinder bagian dalam + bingkai)
    const drumGeo = new CylinderGeometry(6.9, 6.95, 3.6, domeSeg, 1, true);
    // Bingkai lengkung jendela drum
    const drumArchFrame = new ExtrudeGeometry(createArchShape(1.05, 1.85, 0.14), { depth: 0.24, bevelEnabled: false });
    const drumArchFill = new ExtrudeGeometry(createArchFillShape(1.02, 1.82), { depth: 0.04, bevelEnabled: false });

    // Gerbang pintu utama di dinding Selatan (Z = +18)
    const portalOuter = new Shape();
    portalOuter.moveTo(-3.2, 0);
    portalOuter.lineTo(-3.2, 6.6);
    portalOuter.lineTo(3.2, 6.6);
    portalOuter.lineTo(3.2, 0);
    portalOuter.lineTo(2.2, 0);
    portalOuter.lineTo(2.2, 4.1);
    portalOuter.quadraticCurveTo(2.2, 5.75, 0, 6.1);
    portalOuter.quadraticCurveTo(-2.2, 5.75, -2.2, 4.1);
    portalOuter.lineTo(-2.2, 0);
    portalOuter.closePath();
    const entrancePortalGeo = new ExtrudeGeometry(portalOuter, { depth: 0.65, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });

    // Dinding pembatas atas di sekeliling lubang kubah (4 bidang mengelilingi crossing 14.4 x 12)
    const ceilingPlate = new Shape();
    ceilingPlate.moveTo(-14.2, -18.2);
    ceilingPlate.lineTo(14.2, -18.2);
    ceilingPlate.lineTo(14.2, 18.2);
    ceilingPlate.lineTo(-14.2, 18.2);
    ceilingPlate.closePath();
    // Lubang bulat tengah untuk kubah agung
    const hole = new Shape();
    hole.absarc(0, 0, 6.82, 0, Math.PI * 2, true);
    ceilingPlate.holes.push(hole);
    const mainCeilingGeo = new ExtrudeGeometry(ceilingPlate, { depth: 0.45, bevelEnabled: false });
    mainCeilingGeo.rotateX(Math.PI / 2);

    return { domeGeo, drumGeo, drumArchFrame, drumArchFill, entrancePortalGeo, mainCeilingGeo };
  }, [domeSeg]);

  useEffect(() => {
    return () => {
      drumGlassMat.dispose();
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [drumGlassMat, geometries]);

  const targetGlow = useMemo(() => new Color(), []);

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.1);
    targetGlow.set(lighting.windowGlowColor);
    drumGlassMat.color.lerp(targetGlow, 1 - Math.exp(-3.5 * d));
    drumGlassMat.emissive.lerp(targetGlow, 1 - Math.exp(-3.5 * d));
    drumGlassMat.emissiveIntensity = MathUtils.damp(drumGlassMat.emissiveIntensity, lighting.windowGlowIntensity * 1.12, 3.5, d);

    // Animasi engsel daun pintu ganda terbuka mulus agar jalan masuk dari pelataran ke interior terasa nyata
    const targetAngle = doorsOpen ? 1.32 : 0;
    if (leftDoorPivot.current) {
      leftDoorPivot.current.rotation.y = MathUtils.damp(leftDoorPivot.current.rotation.y, targetAngle, 4.2, d);
    }
    if (rightDoorPivot.current) {
      rightDoorPivot.current.rotation.y = MathUtils.damp(rightDoorPivot.current.rotation.y, -targetAngle, 4.2, d);
    }
  });

  // Balok-balok kofer langit-langit pada lorong samping & depan/belakang
  const cofferZPositions = [-15, -9, 9, 15];
  const sideCofferZPositions = [-15, -9, -3, 3, 9, 15];

  return (
    <group name="mosque-shell">
      {/* Lantai Marmer Utama */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow={shadows} material={materials.marbleFloor}>
        <planeGeometry args={[28.6, 36.6]} />
      </mesh>

      {/* Bingkai Inlay Marmer Zamrud & Emas di sekeliling karpet */}
      <group position={[0, 0.005, -0.7]}>
        {/* Sisi kiri & kanan */}
        {[-11.15, 11.15].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadows} material={materials.marbleAccent}>
            <planeGeometry args={[0.26, 29.7]} />
          </mesh>
        ))}
        {/* Sisi depan & belakang */}
        {[-14.85, 14.85].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadows} material={materials.marbleAccent}>
            <planeGeometry args={[22.56, 0.26]} />
          </mesh>
        ))}
        {/* Garis emas tipis di dalam inlay */}
        {[-11.34, 11.34].map((x) => (
          <mesh key={`g-${x}`} position={[x, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.goldInlay}>
            <planeGeometry args={[0.045, 30.0]} />
          </mesh>
        ))}
      </group>

      {/* Hamparan Karpet Sholat Zamrud Tua dengan Garis Shaf */}
      <group position={[0, 0.016, -0.7]}>
        <mesh receiveShadow={shadows} material={materials.carpet}>
          <boxGeometry args={[21.6, 0.032, 29.0]} />
        </mesh>
        {/* Lis tenun emas tepi karpet */}
        {[-10.82, 10.82].map((x) => (
          <mesh key={x} position={[x, 0.001, 0]} receiveShadow={shadows} material={materials.carpetBorder}>
            <boxGeometry args={[0.09, 0.03, 29.08]} />
          </mesh>
        ))}
        {[-14.52, 14.52].map((z) => (
          <mesh key={z} position={[0, 0.001, z]} receiveShadow={shadows} material={materials.carpetBorder}>
            <boxGeometry args={[21.74, 0.03, 0.09]} />
          </mesh>
        ))}
      </group>

      {/* Dinding Kiblat (Utara, Z = -18) */}
      <mesh position={[0, 6.75, -18.2]} receiveShadow={shadows} material={materials.sandstoneWall}>
        <boxGeometry args={[28.8, 13.5, 0.6]} />
      </mesh>
      {/* Dado Keramik Zellij sepanjang dinding Kiblat (kiri & kanan mihrab) */}
      {[-8.4, 8.4].map((x) => (
        <group key={`qibla-dado-${x}`} position={[x, 1.1, -17.86]}>
          <mesh receiveShadow={shadows} material={materials.zellijDado}>
            <boxGeometry args={[11.4, 2.2, 0.08]} />
          </mesh>
          <mesh position={[0, 1.14, 0.04]} material={materials.sandstoneCarved}>
            <boxGeometry args={[11.4, 0.14, 0.14]} />
          </mesh>
        </group>
      ))}
      {/* Plint Marmer bawah dinding Kiblat */}
      <mesh position={[0, 0.14, -17.82]} material={materials.marbleAccent}>
        <boxGeometry args={[28.4, 0.28, 0.12]} />
      </mesh>

      {/* Dinding Selatan / Pintu Utama (Z = +18.2) — DIBUKA DI TENGAH (X ∈ [-2.2, 2.2], Y ∈ [0, 6.0]) agar tembus mulus ke pelataran eksterior! */}
      <mesh position={[-8.3, 6.75, 18.2]} receiveShadow={shadows} castShadow={shadows} material={materials.sandstoneWall}>
        <boxGeometry args={[12.2, 13.5, 0.6]} />
      </mesh>
      <mesh position={[8.3, 6.75, 18.2]} receiveShadow={shadows} castShadow={shadows} material={materials.sandstoneWall}>
        <boxGeometry args={[12.2, 13.5, 0.6]} />
      </mesh>
      <mesh position={[0, 9.75, 18.2]} receiveShadow={shadows} castShadow={shadows} material={materials.sandstoneWall}>
        <boxGeometry args={[4.4, 7.5, 0.6]} />
      </mesh>
      {/* Dado Zellij dinding Selatan (kiri & kanan pintu) */}
      {[-8.8, 8.8].map((x) => (
        <group key={`south-dado-${x}`} position={[x, 1.1, 17.86]}>
          <mesh receiveShadow={shadows} material={materials.zellijDado}>
            <boxGeometry args={[10.4, 2.2, 0.08]} />
          </mesh>
          <mesh position={[0, 1.14, -0.04]} material={materials.sandstoneCarved}>
            <boxGeometry args={[10.4, 0.14, 0.14]} />
          </mesh>
        </group>
      ))}

      {/* Gerbang Pintu Utama Berdaun Kayu Ukir Berengsel (terbuka mulus menuju pelataran!) */}
      <group position={[0, 0, 17.85]} rotation={[0, Math.PI, 0]}>
        <mesh geometry={geometries.entrancePortalGeo} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved} />
        {/* Bingkai emas gerbang */}
        <mesh position={[0, 6.72, 0.34]} material={materials.goldInlay}>
          <boxGeometry args={[6.6, 0.14, 0.72]} />
        </mesh>

        {/* Daun Pintu Kiri (berporos engsel di X = -2.12) */}
        <group ref={leftDoorPivot} position={[-2.12, 0, 0.18]}>
          <group position={[1.04, 2.08, 0]}>
            <mesh castShadow={shadows} receiveShadow={shadows} material={materials.wood}>
              <boxGeometry args={[2.06, 4.16, 0.14]} />
            </mesh>
            <mesh position={[0, 0.85, 0.08]} material={materials.woodDark}>
              <boxGeometry args={[1.45, 1.5, 0.04]} />
            </mesh>
            <mesh position={[0, -0.95, 0.08]} material={materials.woodDark}>
              <boxGeometry args={[1.45, 1.4, 0.04]} />
            </mesh>
            <mesh position={[0.72, -0.1, 0.12]} material={materials.brass}>
              <torusGeometry args={[0.14, 0.025, 10, 20]} />
            </mesh>
          </group>
        </group>

        {/* Daun Pintu Kanan (berporos engsel di X = +2.12) */}
        <group ref={rightDoorPivot} position={[2.12, 0, 0.18]}>
          <group position={[-1.04, 2.08, 0]}>
            <mesh castShadow={shadows} receiveShadow={shadows} material={materials.wood}>
              <boxGeometry args={[2.06, 4.16, 0.14]} />
            </mesh>
            <mesh position={[0, 0.85, 0.08]} material={materials.woodDark}>
              <boxGeometry args={[1.45, 1.5, 0.04]} />
            </mesh>
            <mesh position={[0, -0.95, 0.08]} material={materials.woodDark}>
              <boxGeometry args={[1.45, 1.4, 0.04]} />
            </mesh>
            <mesh position={[-0.72, -0.1, 0.12]} material={materials.brass}>
              <torusGeometry args={[0.14, 0.025, 10, 20]} />
            </mesh>
          </group>
        </group>

        {/* Kisi lengkung transom terbuka di atas pintu (membiarkan cahaya hangat interior tampak dari luar!) */}
        {[-1.2, -0.4, 0.4, 1.2].map((mx) => (
          <mesh key={mx} position={[mx, 5.05, 0.2]} material={materials.brass}>
            <boxGeometry args={[0.055, 1.55, 0.055]} />
          </mesh>
        ))}
      </group>

      {/* Dinding Samping Timur (+X) dan Barat (-X) bagian bawah (di bawah jendela) dan atas (di atas jendela) */}
      {[-1, 1].map((side) => (
        <group key={`side-wall-${side}`}>
          {/* Dinding bawah penuh hingga ambang jendela (Y = 0..2.15) */}
          <mesh position={[side * 14.3, 1.075, 0]} receiveShadow={shadows} material={materials.sandstoneWall}>
            <boxGeometry args={[0.9, 2.15, 36.8]} />
          </mesh>
          {/* Dado Zellij pada dinding samping */}
          <mesh position={[side * 13.82, 1.08, 0]} receiveShadow={shadows} material={materials.zellijDado}>
            <boxGeometry args={[0.08, 2.0, 35.8]} />
          </mesh>
          {/* Ambang batu marmer di atas dado */}
          <mesh position={[side * 13.78, 2.16, 0]} receiveShadow={shadows} material={materials.sandstoneCarved}>
            <boxGeometry args={[0.3, 0.14, 36.0]} />
          </mesh>
          {/* Dinding atas (Y = 9.05..13.5) di atas puncak lengkung jendela */}
          <mesh position={[side * 14.3, 11.275, 0]} receiveShadow={shadows} material={materials.sandstoneWall}>
            <boxGeometry args={[0.9, 4.45, 36.8]} />
          </mesh>
          {/* Kornis horizontal memanjang di puncak dinding */}
          <mesh position={[side * 13.72, 12.2, 0]} material={materials.sandstoneCarved}>
            <boxGeometry args={[0.48, 0.36, 36.0]} />
          </mesh>
          <mesh position={[side * 13.54, 12.02, 0]} material={materials.goldInlay}>
            <boxGeometry args={[0.14, 0.08, 35.8]} />
          </mesh>
        </group>
      ))}

      {/* Langit-langit Utama berlubang bulat untuk Kubah Agung (Y = 12.85) */}
      <mesh geometry={geometries.mainCeilingGeo} position={[0, 13.1, 0]} receiveShadow={shadows} material={materials.sandstoneWall} />

      {/* Panel Kofer Berbingkai Kayu & Batu di lorong tengah (depan & belakang kubah) */}
      {cofferZPositions.map((z) => (
        <group key={`nave-coffer-${z}`} position={[0, 12.56, z]}>
          <mesh material={materials.sandstoneCarved}>
            <boxGeometry args={[13.6, 0.24, 5.2]} />
          </mesh>
          <mesh position={[0, -0.06, 0]} material={materials.woodDark}>
            <boxGeometry args={[11.4, 0.16, 3.6]} />
          </mesh>
          <mesh position={[0, -0.15, 0]} material={materials.goldInlay}>
            <boxGeometry args={[8.8, 0.04, 2.2]} />
          </mesh>
        </group>
      ))}

      {/* Panel Kofer di Lorong Samping Kiri & Kanan */}
      {[-10.6, 10.6].map((x) =>
        sideCofferZPositions.map((z) => (
          <group key={`aisle-coffer-${x}-${z}`} position={[x, 12.56, z]}>
            <mesh material={materials.sandstoneCarved}>
              <boxGeometry args={[5.8, 0.22, 5.1]} />
            </mesh>
            <mesh position={[0, -0.05, 0]} material={materials.woodDark}>
              <boxGeometry args={[4.2, 0.14, 3.5]} />
            </mesh>
          </group>
        )),
      )}

      {/* KUBAH AGUNG TENGAH + DRUM 16 JENDELA CLERESTORY */}
      <group position={[0, 12.8, 0]}>
        {/* Cincin Transisi Bawah Kubah (Pendentive Ring + Lis Emas) */}
        <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.sandstoneCarved}>
          <torusGeometry args={[6.95, 0.34, 14, domeSeg]} />
        </mesh>
        <mesh position={[0, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.goldInlay}>
          <torusGeometry args={[6.88, 0.07, 10, domeSeg]} />
        </mesh>

        {/* Drum Silinder Kubah */}
        <mesh geometry={geometries.drumGeo} position={[0, 2.0, 0]} material={materials.domePlaster} />

        {/* 16 Jendela Lengkung di sekeliling Drum Kubah */}
        {Array.from({ length: DRUM_WINDOWS }, (_, i) => {
          const angle = (i / DRUM_WINDOWS) * Math.PI * 2;
          const r = 6.72;
          return (
            <group key={i} position={[Math.sin(angle) * r, 0.85, Math.cos(angle) * r]} rotation={[0, angle + Math.PI, 0]}>
              <mesh geometry={geometries.drumArchFrame} material={materials.sandstoneCarved} />
              <mesh geometry={geometries.drumArchFill} position={[0, 0, -0.02]} material={drumGlassMat} />
            </group>
          );
        })}

        {/* Cincin Kornis Atas Drum sebelum Kubah */}
        <mesh position={[0, 3.75, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.sandstoneCarved}>
          <torusGeometry args={[6.88, 0.24, 12, domeSeg]} />
        </mesh>
        <mesh position={[0, 3.92, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.goldInlay}>
          <torusGeometry args={[6.76, 0.06, 10, domeSeg]} />
        </mesh>

        {/* Hemisfer Kubah Utama */}
        <mesh geometry={geometries.domeGeo} position={[0, 3.8, 0]} material={materials.domePlaster} />

        {/* 16 Rusuk Radial Kubah */}
        {Array.from({ length: 16 }, (_, i) => {
          const angle = (i / 16) * Math.PI * 2;
          return (
            <group key={`rib-${i}`} position={[0, 3.8, 0]} rotation={[0, angle, 0]}>
              <mesh rotation={[0, 0, 0]} material={i % 2 === 0 ? materials.goldInlay : materials.sandstoneCarved}>
                <torusGeometry args={[6.76, i % 2 === 0 ? 0.065 : 0.09, 6, 24, Math.PI * 0.48]} />
              </mesh>
            </group>
          );
        })}

        {/* Medali Roset Puncak Kubah (tempat lampu gantung utama bertumpu) */}
        <mesh position={[0, 10.48, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.goldInlay}>
          <torusGeometry args={[1.25, 0.08, 10, 32]} />
        </mesh>
        <mesh position={[0, 10.58, 0]} material={materials.brass}>
          <cylinderGeometry args={[0.95, 1.15, 0.16, 16]} />
        </mesh>
      </group>
    </group>
  );
}
