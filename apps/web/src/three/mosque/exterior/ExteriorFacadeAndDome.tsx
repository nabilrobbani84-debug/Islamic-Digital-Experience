import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  ExtrudeGeometry,
  LatheGeometry,
  MathUtils,
  MeshStandardMaterial,
  Object3D,
  Shape,
  Vector2,
  type InstancedMesh,
  type PointLight,
} from "three";
import { createArchFillShape } from "../../lib/geometry";
import type { MosqueMaterialLibrary } from "../materials";
import type { ComputedLightingState } from "../types";

interface ExteriorFacadeAndDomeProps {
  materials: MosqueMaterialLibrary;
  lighting: ComputedLightingState;
  shadows: boolean;
  tier: "high" | "medium" | "low";
}

/** Profil kubah Islam runcing anggun (bukan bola standar) untuk eksterior Kubah Agung. */
function exteriorGrandDomeProfile(radius: number, height: number): Vector2[] {
  const pts: [number, number][] = [
    [1.0, 0.0],
    [1.02, 0.12],
    [1.0, 0.28],
    [0.93, 0.45],
    [0.82, 0.62],
    [0.66, 0.77],
    [0.46, 0.89],
    [0.24, 0.965],
    [0.08, 0.995],
    [0.0, 1.0],
  ];
  return pts.map(([r, y]) => new Vector2(r * radius, y * height));
}

/** Membuat portal pishtaq persegi berlubang lengkung runcing Islam dengan ketebalan penuh. */
function createPishtaqGeometry(outerW: number, outerH: number, archW: number, archH: number, depth: number): ExtrudeGeometry {
  const hw = outerW / 2;
  const ahw = archW / 2;
  const springY = archH * 0.66;

  const shape = new Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, outerH);
  shape.lineTo(hw, outerH);
  shape.lineTo(hw, 0);
  shape.lineTo(ahw, 0);
  shape.lineTo(ahw, springY);
  shape.quadraticCurveTo(ahw, archH * 0.94, 0, archH);
  shape.quadraticCurveTo(-ahw, archH * 0.94, -ahw, springY);
  shape.lineTo(-ahw, 0);
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

const RIB_COUNT = 32;
const DRUM_ARCHES = 16;

/**
 * Fasad monumental eksterior masjid, Kubah Agung berusuk 32 + bulan sabit emas,
 * Gerbang Utama Pishtaq tembus ke interior, Paviliun Gerbang Timur dengan lampu gantung & tangga marmer,
 * jendela mashrabiya fasad berpendar hangat, serta pencahayaan arsitektur senja/malam.
 */
export function ExteriorFacadeAndDome({ materials, lighting, shadows, tier }: ExteriorFacadeAndDomeProps) {
  const facadeGlowMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#ffdf9e",
        emissive: "#ffbe63",
        emissiveIntensity: 1.45,
        roughness: 0.3,
        metalness: 0.08,
      }),
    [],
  );

  const uplightMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#ffe4b5",
        emissive: "#ffbe68",
        emissiveIntensity: 1.5,
        roughness: 0.25,
      }),
    [],
  );

  const portalLightRef = useRef<PointLight>(null);
  const pavilionLightRef = useRef<PointLight>(null);
  const domeUplightRef = useRef<PointLight>(null);
  const ribsInstRef = useRef<InstancedMesh>(null);
  const drumWinInstRef = useRef<InstancedMesh>(null);

  const geometries = useMemo(() => {
    const domeSeg = tier === "high" ? 48 : tier === "medium" ? 32 : 24;
    const outerDome = new LatheGeometry(exteriorGrandDomeProfile(7.35, 7.6), domeSeg);
    // Satu rusuk vertikal melengkung mengikuti kontur kubah (di-instance 32 kali!)
    const ribTube = new LatheGeometry(exteriorGrandDomeProfile(7.45, 7.64), 4, -0.028, 0.056);

    // Gerbang Utama Pishtaq (Z = +18.9) sejajar tepat dengan bukaan pintu interior X ∈ [-2.2, 2.2]
    const centralPishtaq = createPishtaqGeometry(9.4, 15.0, 5.2, 10.6, 1.85);
    const centralInnerArch = createPishtaqGeometry(6.6, 11.4, 4.4, 6.2, 0.9);

    // 4 Teluk Jendela Fasad Selatan mengapit gerbang utama
    const facadeWindowBay = createPishtaqGeometry(4.2, 12.6, 2.75, 9.2, 0.95);
    const facadeWindowGlass = new ExtrudeGeometry(createArchFillShape(2.72, 9.1), { depth: 0.05, bevelEnabled: false });

    // Paviliun Gerbang Timur menonjol di sisi kanan pelataran (persis gambar referensi!)
    const pavilionFrontArch = createPishtaqGeometry(8.8, 13.8, 5.8, 10.4, 1.35);
    const pavilionSideArch = createPishtaqGeometry(7.6, 13.8, 4.8, 9.6, 1.1);

    return {
      outerDome,
      ribTube,
      centralPishtaq,
      centralInnerArch,
      facadeWindowBay,
      facadeWindowGlass,
      pavilionFrontArch,
      pavilionSideArch,
    };
  }, [tier]);

  useEffect(() => {
    const dummy = new Object3D();
    for (let i = 0; i < RIB_COUNT; i++) {
      const a = (i / RIB_COUNT) * Math.PI * 2;
      dummy.position.set(0, 16.45, 0);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ribsInstRef.current?.setMatrixAt(i, dummy.matrix);
    }
    if (ribsInstRef.current) ribsInstRef.current.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < DRUM_ARCHES; i++) {
      const a = (i / DRUM_ARCHES) * Math.PI * 2;
      const r = 7.42;
      dummy.position.set(Math.sin(a) * r, 15.65, Math.cos(a) * r);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      drumWinInstRef.current?.setMatrixAt(i, dummy.matrix);
    }
    if (drumWinInstRef.current) drumWinInstRef.current.instanceMatrix.needsUpdate = true;
  }, [geometries]);

  useEffect(() => {
    return () => {
      facadeGlowMat.dispose();
      uplightMat.dispose();
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [facadeGlowMat, uplightMat, geometries]);

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.1);
    // Kisi fasad & lentera paviliun selalu berpendar hangat (lembut di siang hari, dramatis saat golden hour & malam!)
    const glowTarget = Math.max(0.85, lighting.chandelierGlow * 1.15);
    facadeGlowMat.emissiveIntensity = MathUtils.damp(facadeGlowMat.emissiveIntensity, glowTarget, 3.2, d);

    const extLamp = lighting.exteriorLampIntensity;
    uplightMat.emissiveIntensity = MathUtils.damp(uplightMat.emissiveIntensity, 0.35 + extLamp * 2.2, 3.2, d);

    if (portalLightRef.current) {
      portalLightRef.current.intensity = MathUtils.damp(portalLightRef.current.intensity, 8 + extLamp * 26, 3.0, d);
    }
    if (pavilionLightRef.current) {
      pavilionLightRef.current.intensity = MathUtils.damp(pavilionLightRef.current.intensity, 10 + extLamp * 30, 3.0, d);
    }
    if (domeUplightRef.current) {
      domeUplightRef.current.intensity = MathUtils.damp(domeUplightRef.current.intensity, 4 + extLamp * 42, 3.0, d);
    }
  });

  const facadeWindowXs = [-11.5, -7.1, 7.1, 11.5];

  return (
    <group name="exterior-facade-and-dome">
      {/* === PODIUM / ALAS MONUMENTAL BANGUNAN MASJID (Y = -0.60 .. 0.00) === */}
      <mesh position={[0, -0.32, 0.4]} receiveShadow={shadows} material={materials.sandstoneDark}>
        <boxGeometry args={[30.8, 0.62, 38.6]} />
      </mesh>

      {/* === DINDING PARAPET & KORNIS ATAP BANGUNAN UTAMA (Y = 13.4 .. 14.5) === */}
      <group position={[0, 13.65, 0]}>
        {/* Pelat atap datar eksterior mengelilingi dasar kubah */}
        <mesh position={[0, -0.1, 0]} receiveShadow={shadows} material={materials.sandstoneWall}>
          <boxGeometry args={[29.8, 0.45, 37.6]} />
        </mesh>
        {/* Parapet batu berundak di keempat sisi atap */}
        {[-18.6, 18.6].map((z) => (
          <mesh key={`para-z-${z}`} position={[0, 0.55, z]} castShadow={shadows} material={materials.sandstoneCarved}>
            <boxGeometry args={[30.2, 1.0, 0.65]} />
          </mesh>
        ))}
        {[-14.75, 14.75].map((x) => (
          <mesh key={`para-x-${x}`} position={[x, 0.55, 0]} castShadow={shadows} material={materials.sandstoneCarved}>
            <boxGeometry args={[0.65, 1.0, 37.6]} />
          </mesh>
        ))}
        {/* Kotak transisi berundak penopang drum kubah */}
        <mesh position={[0, 0.88, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved}>
          <boxGeometry args={[17.8, 1.45, 17.8]} />
        </mesh>
        <mesh position={[0, 1.66, 0]} material={materials.sandstoneDark}>
          <boxGeometry args={[18.2, 0.22, 18.2]} />
        </mesh>
      </group>

      {/* === KUBAH AGUNG EKSTERIOR BERUSUK 32 + BULAN SABIT EMAS === */}
      <group name="exterior-grand-dome">
        {/* Drum Silinder Kubah Eksterior */}
        <mesh position={[0, 15.68, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved}>
          <cylinderGeometry args={[7.38, 7.55, 1.75, tier === "low" ? 24 : 40]} />
        </mesh>
        {/* Lis cincin batu berukir atas & bawah drum */}
        <mesh position={[0, 16.52, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.sandstoneDark}>
          <torusGeometry args={[7.45, 0.18, 10, 40]} />
        </mesh>
        <mesh position={[0, 14.95, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.sandstoneDark}>
          <torusGeometry args={[7.62, 0.16, 10, 40]} />
        </mesh>

        {/* 16 Jendela Kecil Melingkar pada Drum Kubah (Instanced) */}
        <instancedMesh ref={drumWinInstRef} args={[undefined, undefined, DRUM_ARCHES]} material={facadeGlowMat}>
          <boxGeometry args={[0.72, 1.05, 0.18]} />
        </instancedMesh>

        {/* Kubah Utama Profil Runcing Islam */}
        <mesh geometry={geometries.outerDome} position={[0, 16.45, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved} />

        {/* 32 Rusuk Vertikal Berelief (Gadroons) — menangkap cahaya miring golden hour dengan dramatis! */}
        <instancedMesh ref={ribsInstRef} args={[geometries.ribTube, undefined, RIB_COUNT]} castShadow={shadows && tier === "high"} material={materials.sandstoneDark} />

        {/* Puncak Finial & Bulan Sabit Emas (Hilal) */}
        <group position={[0, 24.05, 0]}>
          <mesh position={[0, 0.25, 0]} material={materials.brass}>
            <cylinderGeometry args={[0.14, 0.42, 0.55, 12]} />
          </mesh>
          <mesh position={[0, 0.95, 0]} material={materials.brass}>
            <cylinderGeometry args={[0.04, 0.08, 1.1, 10]} />
          </mesh>
          <mesh position={[0, 0.72, 0]} material={materials.goldInlay}>
            <sphereGeometry args={[0.18, 12, 12]} />
          </mesh>
          {/* Bulan Sabit (Hilal) Emas */}
          <mesh position={[0, 1.72, 0]} rotation={[0, 0, Math.PI * 0.78]} material={materials.goldInlay}>
            <torusGeometry args={[0.42, 0.065, 10, 24, Math.PI * 1.45]} />
          </mesh>
        </group>

        {/* Lampu Sorot Hangat Eksterior Kubah (aktif lembut sore, penuh saat malam) */}
        <pointLight ref={domeUplightRef} position={[0, 17.6, 9.8]} color="#ffcb80" intensity={16} distance={34} decay={1.6} />
      </group>

      {/* === FASAD SELATAN MONUMENTAL (Z = +18.7, menghadap pelataran +Z) === */}
      <group name="south-monumental-facade">
        {/* Gerbang Utama Pishtaq Sentral (mengelilingi pintu masuk tembus X ∈ [-2.2, 2.2]) */}
        <group position={[0, 0, 19.35]}>
          <mesh geometry={geometries.centralPishtaq} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved} />
          {/* Bingkai relief ukiran geometris timbul di wajah pishtaq */}
          <mesh position={[0, 12.85, 0.96]} material={materials.sandstoneRelief}>
            <boxGeometry args={[8.4, 3.2, 0.12]} />
          </mesh>
          {[-3.65, 3.65].map((sx) => (
            <mesh key={`pishtaq-side-${sx}`} position={[sx, 6.2, 0.96]} material={materials.sandstoneReliefTall}>
              <boxGeometry args={[1.3, 10.6, 0.12]} />
            </mesh>
          ))}
          {/* Kornis mahkota atas pishtaq */}
          <mesh position={[0, 15.18, 0.1]} castShadow={shadows} material={materials.sandstoneDark}>
            <boxGeometry args={[10.1, 0.42, 2.25]} />
          </mesh>
          {/* Lengkung transisi dalam menuju ambang pintu kayu */}
          <mesh geometry={geometries.centralInnerArch} position={[0, 0, -0.78]} material={materials.sandstoneExtrude} />
          {/* Lampu gantung kecil di serambi gerbang utama */}
          <mesh position={[0, 7.6, 0.1]} material={materials.brass}>
            <cylinderGeometry args={[0.025, 0.025, 3.2, 8]} />
          </mesh>
          <mesh position={[0, 6.0, 0.1]} material={facadeGlowMat}>
            <sphereGeometry args={[0.38, 14, 14]} />
          </mesh>
          <pointLight ref={portalLightRef} position={[0, 5.6, 0.6]} color="#ffc878" intensity={18} distance={22} decay={1.7} />
        </group>

        {/* Tangga Marmer Lebar di Depan Gerbang Utama (5 undakan turun dari Y = 0 ke pelataran Y = -0.60) */}
        {Array.from({ length: 5 }, (_, i) => {
          const y = -0.06 - i * 0.12;
          const z = 19.7 + i * 0.56;
          const w = 10.6 + i * 0.7;
          return (
            <mesh key={`main-step-${i}`} position={[0, y, z]} receiveShadow={shadows} castShadow={shadows} material={materials.courtyardPaving}>
              <boxGeometry args={[w, 0.13, 0.62]} />
            </mesh>
          );
        })}

        {/* 4 Teluk Jendela Lengkung Fasad Bermashrabiya Berpendar Hangat (kiri & kanan Pishtaq) */}
        {facadeWindowXs.map((wx) => (
          <group key={`facade-win-${wx}`} position={[wx, 0, 18.85]}>
            <mesh geometry={geometries.facadeWindowBay} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneExtrude} />
            {/* Panel kaca mashrabiya berpendar cahaya ruang sholat */}
            <mesh geometry={geometries.facadeWindowGlass} position={[0, 0.1, -0.14]} material={facadeGlowMat} />
            {/* Kisi vertikal & horizontal batu/kuningan halus */}
            {[-0.85, 0, 0.85].map((kx) => (
              <mesh key={`kv-${kx}`} position={[kx, 4.3, 0.1]} material={materials.windowLattice}>
                <boxGeometry args={[0.09, 8.2, 0.12]} />
              </mesh>
            ))}
            {[1.6, 3.2, 4.8, 6.4, 7.8].map((ky) => (
              <mesh key={`kh-${ky}`} position={[0, ky, 0.1]} material={materials.windowLattice}>
                <boxGeometry args={[2.7, 0.08, 0.12]} />
              </mesh>
            ))}
            {/* Lampu sorot bawah kecil pada kaki pilaster fasad */}
            <mesh position={[0, 0.08, 0.56]} material={uplightMat}>
              <boxGeometry args={[0.42, 0.08, 0.18]} />
            </mesh>
          </group>
        ))}

        {/* === PAVILIUN GERBANG TIMUR MENONJOL (X = +16.4, Z = +24.8, persis sisi kanan gambar referensi!) === */}
        <group position={[16.4, 0, 24.4]}>
          {/* Wajah Selatan Paviliun (gerbang lengkung monumental menghadap pelataran) */}
          <mesh geometry={geometries.pavilionFrontArch} position={[0, 0, 3.8]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved} />
          {/* Relief spandrel geometris di atas lengkung paviliun */}
          <mesh position={[0, 12.15, 4.52]} material={materials.sandstoneRelief}>
            <boxGeometry args={[7.4, 2.35, 0.12]} />
          </mesh>
          {/* Sisi Barat & Timur Paviliun (lengkung terbuka melintang) */}
          <mesh geometry={geometries.pavilionSideArch} position={[-3.85, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneExtrude} />
          <mesh geometry={geometries.pavilionSideArch} position={[3.85, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneExtrude} />
          {/* Dinding belakang paviliun bernuansa hangat & lengkung kisi mashrabiya redup agar lampu gantung menonjol */}
          <mesh position={[0, 6.9, -3.9]} receiveShadow={shadows} material={materials.sandstoneDark}>
            <boxGeometry args={[8.8, 13.8, 0.9]} />
          </mesh>
          <mesh position={[0, 4.6, -3.38]} receiveShadow={shadows} material={materials.woodDark}>
            <boxGeometry args={[4.4, 8.8, 0.12]} />
          </mesh>
          {[-1.4, -0.45, 0.45, 1.4].map((kx) => (
            <mesh key={`pav-k-${kx}`} position={[kx, 4.6, -3.28]} material={materials.brass}>
              <boxGeometry args={[0.07, 8.6, 0.08]} />
            </mesh>
          ))}
          <mesh position={[0, 13.85, 0]} castShadow={shadows} material={materials.sandstoneCarved}>
            <boxGeometry args={[9.2, 0.6, 8.8]} />
          </mesh>
          {/* Lantai marmer dalam paviliun */}
          <mesh position={[0, -0.02, 0]} receiveShadow={shadows} material={materials.marbleFloor}>
            <boxGeometry args={[8.2, 0.1, 8.2]} />
          </mesh>
          {/* Lampu Gantung Kuningan Berpendar Hangat di dalam Paviliun Timur! */}
          <mesh position={[0, 10.6, 0.2]} material={materials.brass}>
            <cylinderGeometry args={[0.03, 0.03, 5.8, 8]} />
          </mesh>
          <mesh position={[0, 7.6, 0.2]} rotation={[Math.PI / 2, 0, 0]} material={materials.brass}>
            <torusGeometry args={[1.45, 0.06, 8, 28]} />
          </mesh>
          <mesh position={[0, 7.6, 0.2]} material={facadeGlowMat}>
            <sphereGeometry args={[0.48, 14, 14]} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 1.45, 7.75, 0.2 + Math.sin(a) * 1.45]} material={facadeGlowMat}>
                <sphereGeometry args={[0.14, 8, 8]} />
              </mesh>
            );
          })}
          <pointLight ref={pavilionLightRef} position={[0, 7.0, 0.6]} color="#ffc672" intensity={20} distance={26} decay={1.65} />

          {/* Tangga Marmer Lebar Melingkar di Depan & Sisi Barat Paviliun (6 undakan!) */}
          {Array.from({ length: 6 }, (_, i) => {
            const y = -0.05 - i * 0.1;
            const grow = i * 0.52;
            return (
              <mesh
                key={`pav-step-${i}`}
                position={[-grow * 0.32, y, 1.3 + grow * 0.35]}
                receiveShadow={shadows}
                castShadow={shadows}
                material={materials.courtyardPaving}
              >
                <boxGeometry args={[9.4 + grow * 1.35, 0.11, 7.2 + grow * 1.25]} />
              </mesh>
            );
          })}
        </group>

        {/* Sayap Penghubung Sisi Timur di belakang Paviliun */}
        <mesh position={[17.8, 6.2, 16.8]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneWall}>
          <boxGeometry args={[6.8, 12.6, 7.2]} />
        </mesh>
      </group>
    </group>
  );
}
