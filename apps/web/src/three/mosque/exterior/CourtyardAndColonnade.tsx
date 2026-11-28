import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  MathUtils,
  MeshStandardMaterial,
  Object3D,
  ShaderMaterial,
  Shape,
  type InstancedMesh,
} from "three";
import type { MosqueMaterialLibrary } from "../materials";
import type { ComputedLightingState } from "../types";

interface CourtyardAndColonnadeProps {
  materials: MosqueMaterialLibrary;
  lighting: ComputedLightingState;
  shadows: boolean;
  tier: "high" | "medium" | "low";
}

const ARCH_COUNT = 8;
const ARCH_SPAN = 5.4;
const COLONNADE_START_Z = 21.4; // merentang dari Z = 18.7 hingga Z = 61.9 di sisi Barat (X = -20.4)

function createRiwaqArchGeometry(span: number, archH: number, totalH: number, depth: number): ExtrudeGeometry {
  const half = span / 2;
  const openHalf = half - 0.58;
  const springY = archH * 0.62;

  const shape = new Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, totalH);
  shape.lineTo(half, totalH);
  shape.lineTo(half, 0);
  shape.lineTo(openHalf, 0);
  shape.lineTo(openHalf, springY);
  shape.quadraticCurveTo(openHalf, archH * 0.94, 0, archH);
  shape.quadraticCurveTo(-openHalf, archH * 0.94, -openHalf, springY);
  shape.lineTo(-openHalf, 0);
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

const RIWAQ_BEAM_VERT = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const RIWAQ_BEAM_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float fade = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
    float fresnel = pow(abs(dot(vNormal, vViewDir)), 0.78);
    gl_FragColor = vec4(uColor, uOpacity * fade * fresnel);
  }
`;

const BENCH_POSITIONS: readonly { pos: [number, number, number]; rotY: number }[] = [
  { pos: [-16.6, -0.58, 52.8], rotY: 0.08 },
  { pos: [-11.8, -0.58, 39.2], rotY: 0 },
  { pos: [-8.2, -0.58, 31.8], rotY: 0 },
  { pos: [16.2, -0.58, 51.6], rotY: -0.15 },
  { pos: [19.4, -0.58, 41.5], rotY: Math.PI / 2 },
];

/**
 * Pelataran marmer travertine agung, Arkade Riwaq Barat dengan berkas cahaya matahari diagonal,
 * pembatas taman Timur, dan bangku kayu-batu beriluminasi bawah hangat.
 */
export function CourtyardAndColonnade({ materials, lighting, shadows, tier }: CourtyardAndColonnadeProps) {
  const archGeo = useMemo(() => createRiwaqArchGeometry(ARCH_SPAN, 8.2, 10.6, 1.1), []);
  const benchGlowMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#ffe4ae",
        emissive: "#ffba5e",
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
    [],
  );

  const beamMat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: {
          uColor: { value: new Color("#ffd996") },
          uOpacity: { value: 0.16 },
        },
        vertexShader: RIWAQ_BEAM_VERT,
        fragmentShader: RIWAQ_BEAM_FRAG,
      }),
    [],
  );

  const pierBaseRef = useRef<InstancedMesh>(null);
  const pierShaftRef = useRef<InstancedMesh>(null);
  const pierCapRef = useRef<InstancedMesh>(null);
  const uplightRef = useRef<InstancedMesh>(null);

  useEffect(() => {
    const dummy = new Object3D();
    const count = ARCH_COUNT + 1;
    for (let i = 0; i < count; i++) {
      const z = COLONNADE_START_Z - ARCH_SPAN / 2 + i * ARCH_SPAN;

      // Plint kaki kolom arkade
      dummy.position.set(-20.4, -0.15, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pierBaseRef.current?.setMatrixAt(i, dummy.matrix);

      // Batang kolom segi delapan tebal
      dummy.position.set(-20.4, 3.05, z);
      dummy.rotation.set(0, Math.PI / 8, 0);
      dummy.updateMatrix();
      pierShaftRef.current?.setMatrixAt(i, dummy.matrix);

      // Kapital kolom arkade
      dummy.position.set(-20.4, 5.75, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      pierCapRef.current?.setMatrixAt(i, dummy.matrix);

      // Lampu bawah kolom menghadap pelataran
      dummy.position.set(-19.65, -0.45, z);
      dummy.updateMatrix();
      uplightRef.current?.setMatrixAt(i, dummy.matrix);
    }
    for (const m of [pierBaseRef.current, pierShaftRef.current, pierCapRef.current, uplightRef.current]) {
      if (m) m.instanceMatrix.needsUpdate = true;
    }
  }, []);

  useEffect(() => {
    return () => {
      archGeo.dispose();
      benchGlowMat.dispose();
      beamMat.dispose();
    };
  }, [archGeo, benchGlowMat, beamMat]);

  const tmpColor = useMemo(() => new Color(), []);

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.1);
    benchGlowMat.emissiveIntensity = MathUtils.damp(benchGlowMat.emissiveIntensity, 0.45 + lighting.exteriorLampIntensity * 2.2, 3.2, d);

    tmpColor.set(lighting.beamColor);
    beamMat.uniforms.uColor!.value.lerp(tmpColor, 1 - Math.exp(-3.0 * d));
    // Berkas sinar di arkade barat paling dramatis saat matahari datang dari Barat (Ashar / Golden Hour)
    const fromWest = lighting.sunPosition[0] < 4 ? 1.0 : 0.25;
    const targetOp = lighting.beamOpacity * 0.72 * fromWest;
    beamMat.uniforms.uOpacity!.value = MathUtils.damp(beamMat.uniforms.uOpacity!.value as number, targetOp, 3.0, d);
  });

  const archCenters = useMemo(
    () => Array.from({ length: ARCH_COUNT }, (_, i) => COLONNADE_START_Z + i * ARCH_SPAN),
    [],
  );

  return (
    <group name="courtyard-and-colonnade">
      {/* === HAMPARAN TANAH / PLAZA LUAR HORIZON (mencegah tepi dunia kosong) === */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 22]} receiveShadow={shadows} material={materials.sandstoneDark}>
        <planeGeometry args={[240, 240]} />
      </mesh>

      {/* === LANTAI PELATARAN MARMER TRAVERTINE UTAMA (Y = -0.60, berlubang tepat di kolam refleksi X ∈ [-5.4, 5.4], Z ∈ [29.0, 53.5]) === */}
      {/* Bagian Utara kolam (antara fasad Z=18.2 dan kolam Z=29.0) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 23.6]} receiveShadow={shadows} material={materials.courtyardPaving}>
        <planeGeometry args={[62, 10.8]} />
      </mesh>
      {/* Bagian Selatan kolam (Z=53.5 .. 74.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 64.0]} receiveShadow={shadows} material={materials.courtyardPaving}>
        <planeGeometry args={[62, 21.0]} />
      </mesh>
      {/* Bagian Barat kolam (X = -31 .. -5.4, Z = 29.0 .. 53.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-18.2, -0.6, 41.25]} receiveShadow={shadows} material={materials.courtyardPaving}>
        <planeGeometry args={[25.6, 24.5]} />
      </mesh>
      {/* Bagian Timur kolam (X = +5.4 .. +31, Z = 29.0 .. 53.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[18.2, -0.6, 41.25]} receiveShadow={shadows} material={materials.courtyardPaving}>
        <planeGeometry args={[25.6, 24.5]} />
      </mesh>

      {/* Lis Batu Dekoratif Geometris Pelataran */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-18.8, -0.588, 41.0]} material={materials.courtyardTrim}>
        <planeGeometry args={[0.55, 44.0]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[22.4, -0.588, 44.5]} material={materials.courtyardTrim}>
        <planeGeometry args={[0.55, 36.0]} />
      </mesh>

      {/* === ARKADE RIWAQ BARAT MONUMENTAL (8 LENGKUNG BESAR, X = -20.4) === */}
      <group name="west-riwaq-colonnade">
        {/* Undakan lantai serambi arkade naik 24cm dari pelataran */}
        <mesh position={[-23.2, -0.48, 40.4]} receiveShadow={shadows} castShadow={shadows} material={materials.courtyardPaving}>
          <boxGeometry args={[7.2, 0.24, 44.8]} />
        </mesh>
        {/* Deretan 8 Lengkung Runcing Batu Pasir */}
        {archCenters.map((z) => (
          <mesh
            key={`riwaq-arch-${z}`}
            geometry={archGeo}
            position={[-20.4, -0.36, z]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow={shadows}
            receiveShadow={shadows}
            material={materials.sandstoneExtrude}
          />
        ))}
        {/* Kornis Parapet Memanjang Atas Arkade */}
        <mesh position={[-20.4, 10.45, 40.3]} castShadow={shadows} material={materials.sandstoneCarved}>
          <boxGeometry args={[1.38, 0.45, 44.2]} />
        </mesh>
        {/* Atap Serambi & Dinding Belakang Berjendela Lengkung */}
        <mesh position={[-23.4, 10.05, 40.3]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneWall}>
          <boxGeometry args={[6.2, 0.55, 44.2]} />
        </mesh>
        <mesh position={[-26.5, 4.9, 40.3]} receiveShadow={shadows} material={materials.sandstoneWall}>
          <boxGeometry args={[0.7, 10.8, 44.2]} />
        </mesh>

        {/* Kolom-kolom Penopang Arkade (Instanced untuk draw call minimal) */}
        <instancedMesh ref={pierBaseRef} args={[undefined, undefined, ARCH_COUNT + 1]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneDark}>
          <boxGeometry args={[1.45, 0.9, 1.45]} />
        </instancedMesh>
        <instancedMesh ref={pierShaftRef} args={[undefined, undefined, ARCH_COUNT + 1]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved}>
          <cylinderGeometry args={[0.58, 0.64, 5.5, 8]} />
        </instancedMesh>
        <instancedMesh ref={pierCapRef} args={[undefined, undefined, ARCH_COUNT + 1]} castShadow={shadows} material={materials.sandstoneDark}>
          <boxGeometry args={[1.42, 0.44, 1.42]} />
        </instancedMesh>
        <instancedMesh ref={uplightRef} args={[undefined, undefined, ARCH_COUNT + 1]} material={benchGlowMat}>
          <boxGeometry args={[0.24, 0.14, 0.5]} />
        </instancedMesh>

        {/* Berkas Cahaya Matahari Sore Volumetrik Menembus Arkade Barat menuju Pelataran! */}
        {tier !== "low" &&
          archCenters.slice(0, 6).map((z) => (
            <group key={`riwaq-beam-${z}`} position={[-19.8, 5.8, z]} rotation={[0, 0, 0.92]}>
              <mesh position={[0, -5.8, 0]} material={beamMat}>
                <cylinderGeometry args={[1.55, 2.95, 13.8, 10, 1, true]} />
              </mesh>
            </group>
          ))}
      </group>

      {/* === DINDING PERIMETER RENDAH SISI TIMUR & BELAKANG PELATARAN === */}
      <mesh position={[27.2, 0.7, 45.0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneWall}>
        <boxGeometry args={[0.85, 2.6, 36.0]} />
      </mesh>
      <mesh position={[27.2, 2.08, 45.0]} material={materials.sandstoneCarved}>
        <boxGeometry args={[1.1, 0.22, 36.4]} />
      </mesh>
      {/* Dinding perimeter Selatan rendah di ujung pelataran (Z = +69) */}
      <mesh position={[0, 0.55, 69.5]} receiveShadow={shadows} material={materials.sandstoneWall}>
        <boxGeometry args={[56.0, 2.3, 0.9]} />
      </mesh>

      {/* === BANGKU PELATARAN KAYU & BATU BERILUMINASI HANGAT === */}
      {BENCH_POSITIONS.map((b, idx) => (
        <group key={`bench-${idx}`} position={b.pos} rotation={[0, b.rotY, 0]}>
          {/* Kaki batu travertine */}
          <mesh position={[-1.05, 0.22, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneDark}>
            <boxGeometry args={[0.38, 0.44, 0.74]} />
          </mesh>
          <mesh position={[1.05, 0.22, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneDark}>
            <boxGeometry args={[0.38, 0.44, 0.74]} />
          </mesh>
          {/* Dudukan papan kayu cedar hangat */}
          <mesh position={[0, 0.47, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.wood}>
            <boxGeometry args={[2.7, 0.1, 0.8]} />
          </mesh>
          {/* Strip lampu LED hangat tersembunyi di bawah bangku (persis gambar referensi!) */}
          <mesh position={[0, 0.38, 0.32]} material={benchGlowMat}>
            <boxGeometry args={[1.75, 0.045, 0.06]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
