import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshReflectorMaterial } from "@react-three/drei";
import { Color, ShaderMaterial, Vector2 } from "three";
import type { MosqueMaterialLibrary } from "../materials";
import type { ComputedLightingState } from "../types";

interface ReflectivePoolProps {
  materials: MosqueMaterialLibrary;
  lighting: ComputedLightingState;
  tier: "high" | "medium" | "low";
  animated: boolean;
}

const LOW_WATER_VERT = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LOW_WATER_FRAG = `
  uniform float uTime;
  uniform vec3 uWaterTint;
  uniform vec3 uSkyTint;
  uniform vec3 uHorizonTint;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ripple = sin(vUv.x * 28.0 + uTime * 0.8) * 0.015 + cos(vUv.y * 42.0 - uTime * 0.6) * 0.015;
    vec3 n = normalize(vec3(ripple, 1.0, ripple));
    float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);
    vec3 refl = mix(uHorizonTint, uSkyTint, clamp(vUv.y * 0.85, 0.0, 1.0));
    vec3 col = mix(uWaterTint, refl, clamp(0.28 + fresnel * 0.65, 0.0, 0.92));
    gl_FragColor = vec4(col, 0.94);
  }
`;

/**
 * Kolam Refleksi Pelataran (X ∈ [-5.4, 5.4], Z ∈ [29.0, 53.5]):
 * - High / Medium tier: planar real-time reflection (MeshReflectorMaterial) memantulkan kubah agung,
 *   menara, gerbang bercahaya, dan langit dengan riak normal-map halus!
 * - Low tier: Fresnel water shader ringan tanpa render pass ekstra.
 */
export function ReflectivePool({ materials, lighting, tier, animated }: ReflectivePoolProps) {
  const normalScale = useMemo(() => new Vector2(0.038, 0.038), []);
  const tmpWater = useMemo(() => new Color(), []);
  const tmpSky = useMemo(() => new Color(), []);
  const tmpHor = useMemo(() => new Color(), []);
  const reflectorRef = useRef<{ color: Color } | null>(null);

  const lowWaterMat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
          uWaterTint: { value: new Color(lighting.waterTint) },
          uSkyTint: { value: new Color(lighting.skyMidColor) },
          uHorizonTint: { value: new Color(lighting.skyHorizonColor) },
        },
        vertexShader: LOW_WATER_VERT,
        fragmentShader: LOW_WATER_FRAG,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- diupdate secara halus dalam useFrame
    [],
  );

  useEffect(() => () => lowWaterMat.dispose(), [lowWaterMat]);

  useFrame((state, delta) => {
    const d = Math.min(delta, 0.1);
    const k = 1 - Math.exp(-3.0 * d);

    if (animated) {
      // Riak air tenang yang sangat lembut (bukan ombak besar)
      materials.atlas.waterNormal.offset.x = (materials.atlas.waterNormal.offset.x + d * 0.011) % 1;
      materials.atlas.waterNormal.offset.y = (materials.atlas.waterNormal.offset.y + d * 0.007) % 1;
    }

    tmpWater.set(lighting.waterTint);
    if (reflectorRef.current?.color) {
      reflectorRef.current.color.lerp(tmpWater, k);
    }

    if (tier === "low") {
      lowWaterMat.uniforms.uTime!.value = animated ? state.clock.elapsedTime : 0;
      tmpSky.set(lighting.skyMidColor);
      tmpHor.set(lighting.skyHorizonColor);
      lowWaterMat.uniforms.uWaterTint!.value.lerp(tmpWater, k);
      lowWaterMat.uniforms.uSkyTint!.value.lerp(tmpSky, k);
      lowWaterMat.uniforms.uHorizonTint!.value.lerp(tmpHor, k);
    }
  });

  return (
    <group position={[0, -0.6, 41.25]} name="exterior-reflective-pool">
      {/* Dasar kolam batu gelap dangkal (memberi kedalaman warna air alami) */}
      <mesh position={[0, -0.28, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10.8, 24.5]} />
        <meshStandardMaterial color="#192128" roughness={0.85} metalness={0.05} />
      </mesh>

      {/* Dinding dalam & lis coping batu travertine di keempat tepi kolam */}
      {[-5.48, 5.48].map((x) => (
        <mesh key={`rim-x-${x}`} position={[x, -0.05, 0]} material={materials.courtyardTrim}>
          <boxGeometry args={[0.26, 0.24, 24.9]} />
        </mesh>
      ))}
      {[-12.33, 12.33].map((z) => (
        <mesh key={`rim-z-${z}`} position={[0, -0.05, z]} material={materials.courtyardTrim}>
          <boxGeometry args={[11.2, 0.24, 0.26]} />
        </mesh>
      ))}

      {/* Permukaan Air Kolam Refleksi */}
      <mesh position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10.72, 24.42]} />
        {tier !== "low" ? (
          <MeshReflectorMaterial
            ref={reflectorRef as never}
            resolution={tier === "high" ? 512 : 256}
            mirror={0.9}
            blur={[28, 12]}
            mixBlur={0.18}
            mixStrength={1.65}
            mixContrast={1.08}
            roughness={0.09}
            metalness={0.18}
            depthScale={0.2}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color={lighting.waterTint}
            normalMap={materials.atlas.waterNormal}
            normalScale={normalScale}
          />
        ) : (
          <primitive object={lowWaterMat} attach="material" />
        )}
      </mesh>
    </group>
  );
}
