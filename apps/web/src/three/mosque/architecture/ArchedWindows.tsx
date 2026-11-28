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
  type Group,
  type InstancedMesh,
} from "three";
import { createArchFillShape } from "../../lib/geometry";
import type { MosqueMaterialLibrary } from "../materials";
import type { ComputedLightingState } from "../types";

interface ArchedWindowsProps {
  materials: MosqueMaterialLibrary;
  lighting: ComputedLightingState;
  shadows: boolean;
  tier: "high" | "medium" | "low";
}

// 6 teluk terbuka pada dinding Timur & Barat (tepat di antara pilaster Z = -12,-6,0,6,12)
const WINDOW_Z = [-15, -9, -3, 3, 9, 15] as const;

/** Membentuk dinding batu berlubang lengkung jendela setebal 0,9m agar kedalaman relung tampak nyata. */
function createWindowBayWallGeometry(bayWidth: number, winWidth: number, height: number, depth: number): ExtrudeGeometry {
  const halfBay = bayWidth / 2;
  const halfWin = winWidth / 2;
  const springY = height * 0.67;

  const shape = new Shape();
  shape.moveTo(-halfBay, 0);
  shape.lineTo(-halfBay, height);
  shape.lineTo(halfBay, height);
  shape.lineTo(halfBay, 0);
  shape.lineTo(halfWin, 0);
  shape.lineTo(halfWin, springY);
  shape.quadraticCurveTo(halfWin, height * 0.96, 0, height - 0.14);
  shape.quadraticCurveTo(-halfWin, height * 0.96, -halfWin, springY);
  shape.lineTo(-halfWin, 0);
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

const BEAM_VERTEX = `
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

const BEAM_FRAGMENT = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    // vUv.y = 1 di jendela, 0 di lantai -> memudar mulus menuju ujung lantai
    float lengthFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
    // Tepi lembut berbasis sudut pandang agar tidak tampak seperti papan datar
    float edgeFade = pow(abs(dot(vNormal, vViewDir)), 0.72);
    // Garis kisi mashrabiya halus di dalam berkas cahaya
    float lattice = 0.82 + 0.18 * sin(vUv.x * 25.1327);
    float alpha = uOpacity * lengthFade * edgeFade * lattice;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/** Deretan jendela lengkung monumental + kisi geometris mashrabiya 3D + berkas cahaya matahari volumetrik ringan. */
export function ArchedWindows({ materials, lighting, shadows, tier }: ArchedWindowsProps) {
  const glassMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#fff5df",
        emissive: "#ffe9bf",
        emissiveIntensity: 2.1,
        roughness: 0.25,
        metalness: 0.05,
        side: DoubleSide,
      }),
    [],
  );

  const beamMatEast = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: {
          uColor: { value: new Color("#ffefd1") },
          uOpacity: { value: 0.22 },
        },
        vertexShader: BEAM_VERTEX,
        fragmentShader: BEAM_FRAGMENT,
      }),
    [],
  );

  const beamMatWest = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: {
          uColor: { value: new Color("#ffd494") },
          uOpacity: { value: 0.04 },
        },
        vertexShader: BEAM_VERTEX,
        fragmentShader: BEAM_FRAGMENT,
      }),
    [],
  );

  const geometries = useMemo(() => {
    const bayWall = createWindowBayWallGeometry(5.05, 3.25, 6.9, 0.92);
    const glassPane = new ExtrudeGeometry(createArchFillShape(3.22, 6.72), { depth: 0.04, bevelEnabled: false });
    return { bayWall, glassPane };
  }, []);

  // InstancedMesh untuk seluruh kisi-kisi geometris Mashrabiya di 12 jendela besar
  const barInstRef = useRef<InstancedMesh>(null);
  const diamondInstRef = useRef<InstancedMesh>(null);
  const eastBeamsRef = useRef<Group>(null);
  const westBeamsRef = useRef<Group>(null);

  const latticeCounts = useMemo(() => {
    // Tiap jendela: 4 batang vertikal + 7 batang horizontal = 11 batang, 12 jendela = 132
    // Tiap jendela: 12 berlian/bintang geometris = 144
    return { bars: WINDOW_Z.length * 2 * 11, diamonds: WINDOW_Z.length * 2 * 12 };
  }, []);

  useEffect(() => {
    const dummy = new Object3D();
    let barIdx = 0;
    let diaIdx = 0;

    for (const side of [-1, 1]) {
      const xPos = side * 14.08;
      const rotY = side === 1 ? -Math.PI / 2 : Math.PI / 2;

      for (const zCenter of WINDOW_Z) {
        // 4 batang vertikal
        const vOffsets = [-1.1, -0.37, 0.37, 1.1];
        for (const dz of vOffsets) {
          const h = Math.abs(dz) > 0.8 ? 5.4 : 6.25;
          dummy.position.set(xPos, 2.15 + h / 2, zCenter + dz);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(0.065, h, 0.08);
          dummy.updateMatrix();
          barInstRef.current?.setMatrixAt(barIdx++, dummy.matrix);
        }
        // 7 batang horizontal
        for (let r = 0; r < 7; r++) {
          const y = 2.85 + r * 0.82;
          const w = r >= 5 ? 3.1 - (r - 4) * 0.68 : 3.18;
          dummy.position.set(xPos, y, zCenter);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(w, 0.065, 0.08);
          dummy.updateMatrix();
          barInstRef.current?.setMatrixAt(barIdx++, dummy.matrix);
        }
        // 12 ornamen kisi geometris bintang/belah ketupat di persimpangan kisi
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 3; c++) {
            const y = 3.26 + r * 1.15;
            const dz = (c - 1) * 0.78;
            dummy.position.set(xPos, y, zCenter + dz);
            dummy.rotation.set(0, rotY, Math.PI / 4);
            dummy.scale.set(0.46, 0.46, 0.07);
            dummy.updateMatrix();
            diamondInstRef.current?.setMatrixAt(diaIdx++, dummy.matrix);
          }
        }
      }
    }

    if (barInstRef.current) barInstRef.current.instanceMatrix.needsUpdate = true;
    if (diamondInstRef.current) diamondInstRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(() => {
    return () => {
      glassMat.dispose();
      beamMatEast.dispose();
      beamMatWest.dispose();
      geometries.bayWall.dispose();
      geometries.glassPane.dispose();
    };
  }, [glassMat, beamMatEast, beamMatWest, geometries]);

  const targetGlowColor = useMemo(() => new Color(), []);
  const targetBeamColor = useMemo(() => new Color(), []);

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.1);
    const k = 1 - Math.exp(-3.5 * d);

    targetGlowColor.set(lighting.windowGlowColor);
    glassMat.color.lerp(targetGlowColor, k);
    glassMat.emissive.lerp(targetGlowColor, k);
    glassMat.emissiveIntensity = MathUtils.damp(glassMat.emissiveIntensity, lighting.windowGlowIntensity, 3.5, d);

    targetBeamColor.set(lighting.beamColor);
    beamMatEast.uniforms.uColor!.value.lerp(targetBeamColor, k);
    beamMatWest.uniforms.uColor!.value.lerp(targetBeamColor, k);

    // Arahkan berkas cahaya dari sisi Timur (+X) saat pagi/Dzuhur, atau Barat (-X) saat Ashar/Maghrib
    const sunFromEast = lighting.sunPosition[0] >= 0;
    const eastFactor = sunFromEast ? MathUtils.clamp(Math.abs(lighting.sunPosition[0]) / 24 + 0.35, 0.25, 1) : 0.12;
    const westFactor = !sunFromEast ? MathUtils.clamp(Math.abs(lighting.sunPosition[0]) / 24 + 0.35, 0.25, 1) : 0.12;

    const eastOpacity = lighting.beamOpacity * eastFactor;
    const westOpacity = lighting.beamOpacity * westFactor;

    beamMatEast.uniforms.uOpacity!.value = MathUtils.damp(beamMatEast.uniforms.uOpacity!.value as number, eastOpacity, 3.2, d);
    beamMatWest.uniforms.uOpacity!.value = MathUtils.damp(beamMatWest.uniforms.uOpacity!.value as number, westOpacity, 3.2, d);

    // Sudut kemiringan berkas mengikuti elevasi matahari secara halus
    const elev = Math.atan2(lighting.sunPosition[1], Math.max(8, Math.abs(lighting.sunPosition[0])));
    const tilt = MathUtils.clamp(Math.PI / 2 - elev * 0.72, 0.42, 1.18);
    if (eastBeamsRef.current) {
      eastBeamsRef.current.children.forEach((child) => {
        child.rotation.z = MathUtils.damp(child.rotation.z, -tilt, 3.0, d);
      });
    }
    if (westBeamsRef.current) {
      westBeamsRef.current.children.forEach((child) => {
        child.rotation.z = MathUtils.damp(child.rotation.z, tilt, 3.0, d);
      });
    }
  });

  const showBeams = tier !== "low";

  return (
    <group name="arched-windows">
      {/* 12 Relung Jendela Lengkung Dinding Timur (+X) dan Barat (-X) */}
      {[-1, 1].map((side) =>
        WINDOW_Z.map((z) => (
          <group key={`win-${side}-${z}`} position={[side * 14.28, 2.15, z]} rotation={[0, side === 1 ? -Math.PI / 2 : Math.PI / 2, 0]}>
            {/* Dinding batu berlubang lengkung dengan kedalaman 0,92m */}
            <mesh geometry={geometries.bayWall} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneExtrude} />
            {/* Panel kaca bercahaya di sisi luar relung */}
            <mesh geometry={geometries.glassPane} position={[0, 0, -0.34]} material={glassMat} />
          </group>
        )),
      )}

      {/* Kisi Geometris Mashrabiya 3D (2 InstancedMesh untuk seluruh 12 jendela) */}
      <instancedMesh ref={barInstRef} args={[undefined, undefined, latticeCounts.bars]} castShadow={shadows} material={materials.windowLattice}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={diamondInstRef} args={[undefined, undefined, latticeCounts.diamonds]} material={materials.brass}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Berkas Cahaya Volumetrik Ringan dari Jendela Timur (+X) */}
      {showBeams && (
        <group ref={eastBeamsRef}>
          {WINDOW_Z.slice(0, 5).map((z) => (
            <group key={`beam-e-${z}`} position={[13.6, 6.2, z]} rotation={[0, 0, -0.82]}>
              <mesh position={[0, -6.2, 0]} material={beamMatEast}>
                <cylinderGeometry args={[1.35, 2.65, 13.5, 12, 1, true]} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Berkas Cahaya Volumetrik Ringan dari Jendela Barat (-X) */}
      {showBeams && (
        <group ref={westBeamsRef}>
          {WINDOW_Z.slice(0, 5).map((z) => (
            <group key={`beam-w-${z}`} position={[-13.6, 6.2, z]} rotation={[0, 0, 0.82]}>
              <mesh position={[0, -6.2, 0]} material={beamMatWest}>
                <cylinderGeometry args={[1.35, 2.65, 13.5, 12, 1, true]} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}
