import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Stars } from "@react-three/drei";
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Fog,
  MathUtils,
  ShaderMaterial,
  Vector3,
  type AmbientLight,
  type DirectionalLight,
  type HemisphereLight,
  type Points,
  type PointsMaterial,
} from "three";
import { seededRandom } from "../../lib/geometry";
import type { ComputedLightingState } from "../types";

interface MosqueLightingProps {
  lighting: ComputedLightingState;
  shadowIntensity: number;
  shadows: boolean;
  tier: "high" | "medium" | "low";
  animated: boolean;
}

const SKY_VERTEX = `
  varying vec3 vWorldDir;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

/** Shader langit atmosfer real-time: gradasi realistis, pendar matahari (Mie), dan awan cirrus tipis bergerak lembut. */
const SKY_FRAGMENT = `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uCloudTint;
  uniform float uTime;
  uniform float uSunVis;
  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.02 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.05, 1.0);

    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
    col = mix(col, uTop, smoothstep(0.24, 0.85, h));

    // Pendar atmosfer hangat di sekitar cakrawala & arah matahari (Mie scattering)
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 7.0) * 0.42 * uSunVis;
    float disc = smoothstep(0.9965, 0.9994, sunDot) * 1.15 * uSunVis;
    col += uSunColor * (halo + disc);

    // Awan tipis lembut pada ketinggian langit (tidak muncul di bawah cakrawala)
    if (h > 0.03) {
      vec2 cloudUv = dir.xz / (h + 0.24) * 1.35 + vec2(uTime * 0.004, uTime * 0.002);
      float c = fbm(cloudUv);
      float cloudMask = smoothstep(0.52, 0.82, c) * smoothstep(0.03, 0.18, h) * (1.0 - smoothstep(0.55, 0.95, h));
      vec3 cloudCol = mix(uCloudTint, uSunColor, pow(sunDot, 3.0) * 0.45 * uSunVis);
      col = mix(col, cloudCol, cloudMask * 0.36);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

function DustMotes({ count, opacity, color, animated }: { count: number; opacity: number; color: string; animated: boolean }) {
  const ref = useRef<Points>(null);
  const matRef = useRef<PointsMaterial>(null);

  const { geometry, speeds, phases } = useMemo(() => {
    const rand = seededRandom(191);
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    const phs = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * 24;
      pos[i * 3 + 1] = 0.8 + rand() * 11.5;
      pos[i * 3 + 2] = (rand() - 0.5) * 32;
      spd[i] = 0.04 + rand() * 0.09;
      phs[i] = rand() * Math.PI * 2;
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    return { geometry: geo, speeds: spd, phases: phs };
  }, [count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const targetColor = useMemo(() => new Color(), []);

  useFrame((state, delta) => {
    const d = Math.min(delta, 0.05);
    if (matRef.current) {
      targetColor.set(color);
      matRef.current.color.lerp(targetColor, 1 - Math.exp(-3 * d));
      matRef.current.opacity = MathUtils.damp(matRef.current.opacity, opacity, 3, d);
    }
    if (!animated || !ref.current) return;
    const attr = ref.current.geometry.getAttribute("position") as BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const xi = i * 3;
      const yi = xi + 1;
      let y = (arr[yi] ?? 1) + (speeds[i] ?? 0.06) * d;
      if (y > 12.2) y = 0.7;
      arr[yi] = y;
      arr[xi] = (arr[xi] ?? 0) + Math.sin(t * 0.35 + (phases[i] ?? 0)) * 0.003;
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial ref={matRef} size={0.055} color={color} transparent opacity={opacity} depthWrite={false} sizeAttenuation blending={AdditiveBlending} />
    </points>
  );
}

/**
 * Mesin pencahayaan terpadu untuk Eksterior, Pelataran, dan Interior Masjid:
 * - SkyDome atmosferik dengan solar disc, awan cirrus tipis, & bintang malam,
 * - Matahari terarah dengan shadow frustum luas meliputi pelataran, arkade, menara, kubah & ruang sholat,
 * - Procedural HDR Environment Lightformers + kabut atmosfer halus + debu cahaya.
 */
export function MosqueLighting({ lighting, shadowIntensity, shadows, tier, animated }: MosqueLightingProps) {
  const { gl, scene } = useThree();
  const sunRef = useRef<DirectionalLight>(null);
  const fillRef = useRef<DirectionalLight>(null);
  const hemiRef = useRef<HemisphereLight>(null);
  const ambRef = useRef<AmbientLight>(null);

  const skyMat = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: new Color(lighting.skyTopColor) },
          uMid: { value: new Color(lighting.skyMidColor) },
          uHorizon: { value: new Color(lighting.skyHorizonColor) },
          uSunDir: { value: new Vector3(...lighting.sunPosition).normalize() },
          uSunColor: { value: new Color(lighting.sunColor) },
          uCloudTint: { value: new Color(lighting.cloudTint) },
          uTime: { value: 0 },
          uSunVis: { value: lighting.isNight ? 0 : 1 },
        },
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- diupdate secara halus dalam useFrame
    [],
  );

  useEffect(() => {
    const fog = new Fog(lighting.fogColor, lighting.fogNear, lighting.fogFar);
    scene.fog = fog;
    scene.background = new Color(lighting.skyHorizonColor);
    return () => {
      scene.fog = null;
      skyMat.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dibuat sekali lalu di-lerp per frame
  }, [scene, skyMat]);

  const tmpSun = useMemo(() => new Color(), []);
  const tmpAmb = useMemo(() => new Color(), []);
  const tmpHemiSky = useMemo(() => new Color(), []);
  const tmpHemiGnd = useMemo(() => new Color(), []);
  const tmpFog = useMemo(() => new Color(), []);
  const tmpTop = useMemo(() => new Color(), []);
  const tmpMid = useMemo(() => new Color(), []);
  const tmpHor = useMemo(() => new Color(), []);
  const tmpCloud = useMemo(() => new Color(), []);
  const tmpSunDir = useMemo(() => new Vector3(), []);

  useFrame((state, delta) => {
    const d = Math.min(delta, 0.1);
    const k = 1 - Math.exp(-3.2 * d);

    // 1. Matahari utama (bayangan menyapu dari pelataran, arkade, menara, hingga interior)
    if (sunRef.current) {
      sunRef.current.position.x = MathUtils.damp(sunRef.current.position.x, lighting.sunPosition[0], 2.8, d);
      sunRef.current.position.y = MathUtils.damp(sunRef.current.position.y, lighting.sunPosition[1], 2.8, d);
      sunRef.current.position.z = MathUtils.damp(sunRef.current.position.z, lighting.sunPosition[2], 2.8, d);
      tmpSun.set(lighting.sunColor);
      sunRef.current.color.lerp(tmpSun, k);
      sunRef.current.intensity = MathUtils.damp(sunRef.current.intensity, lighting.sunIntensity, 3.2, d);
      sunRef.current.shadow.intensity = MathUtils.clamp(shadowIntensity, 0.25, 1.35);
    }

    // 2. Pantulan lembut dari marmer pelataran & langit berlawanan
    if (fillRef.current) {
      fillRef.current.position.x = MathUtils.damp(fillRef.current.position.x, -lighting.sunPosition[0] * 0.55, 2.5, d);
      fillRef.current.position.y = MathUtils.damp(fillRef.current.position.y, 14.0, 2.5, d);
      fillRef.current.position.z = MathUtils.damp(fillRef.current.position.z, 26.0, 2.5, d);
      const bounceContrast = MathUtils.clamp(1.25 - (shadowIntensity - 1.0) * 0.45, 0.35, 1.5);
      fillRef.current.intensity = MathUtils.damp(fillRef.current.intensity, lighting.sunIntensity * 0.26 * bounceContrast, 3.0, d);
      fillRef.current.color.lerp(tmpSun, k);
    }

    // 3. Hemisphere & Ambient
    if (hemiRef.current) {
      tmpHemiSky.set(lighting.hemiSkyColor);
      tmpHemiGnd.set(lighting.hemiGroundColor);
      hemiRef.current.color.lerp(tmpHemiSky, k);
      hemiRef.current.groundColor.lerp(tmpHemiGnd, k);
      hemiRef.current.intensity = MathUtils.damp(hemiRef.current.intensity, lighting.hemiIntensity, 3.2, d);
    }

    if (ambRef.current) {
      tmpAmb.set(lighting.ambientColor);
      ambRef.current.color.lerp(tmpAmb, k);
      const shadowAmbientAdj = MathUtils.clamp(1.0 - (shadowIntensity - 1.0) * 0.3, 0.55, 1.35);
      ambRef.current.intensity = MathUtils.damp(ambRef.current.intensity, lighting.ambientIntensity * shadowAmbientAdj, 3.2, d);
    }

    // 4. Fog, Background, SkyDome & ToneMapping Exposure
    if (scene.fog instanceof Fog) {
      tmpFog.set(lighting.fogColor);
      scene.fog.color.lerp(tmpFog, k);
      scene.fog.near = MathUtils.damp(scene.fog.near, lighting.fogNear, 3.0, d);
      scene.fog.far = MathUtils.damp(scene.fog.far, lighting.fogFar, 3.0, d);
    }
    if (scene.background instanceof Color) {
      tmpHor.set(lighting.skyHorizonColor);
      scene.background.lerp(tmpHor, k);
    }

    tmpTop.set(lighting.skyTopColor);
    tmpMid.set(lighting.skyMidColor);
    tmpHor.set(lighting.skyHorizonColor);
    tmpCloud.set(lighting.cloudTint);
    tmpSunDir.set(...lighting.sunPosition).normalize();

    skyMat.uniforms.uTop!.value.lerp(tmpTop, k);
    skyMat.uniforms.uMid!.value.lerp(tmpMid, k);
    skyMat.uniforms.uHorizon!.value.lerp(tmpHor, k);
    skyMat.uniforms.uCloudTint!.value.lerp(tmpCloud, k);
    skyMat.uniforms.uSunColor!.value.lerp(tmpSun, k);
    skyMat.uniforms.uSunDir!.value.lerp(tmpSunDir, k).normalize();
    skyMat.uniforms.uSunVis!.value = MathUtils.damp(skyMat.uniforms.uSunVis!.value as number, lighting.isNight ? 0.0 : 1.0, 2.8, d);
    if (animated) skyMat.uniforms.uTime!.value = state.clock.elapsedTime;

    gl.toneMappingExposure = MathUtils.damp(gl.toneMappingExposure, lighting.exposure, 3.2, d);
    scene.environmentIntensity = MathUtils.damp(scene.environmentIntensity, lighting.environmentIntensity, 3.0, d);
  });

  const shadowMapSize = tier === "high" ? 2048 : 1024;
  const dustCount = tier === "high" ? 300 : tier === "medium" ? 150 : 50;

  return (
    <group name="mosque-lighting">
      {/* Kubah Langit Atmosferik (radius 185m merangkum kompleks eksterior & interior) */}
      <mesh position={[0, 0, 18]} renderOrder={-2} material={skyMat}>
        <sphereGeometry args={[185, 32, 20]} />
      </mesh>

      {/* Bintang Langit Malam (muncul halus saat Subuh, Maghrib akhir, & Isya) */}
      {lighting.starsOpacity > 0.05 && (
        <Stars
          radius={145}
          depth={25}
          count={tier === "low" ? 600 : 1800}
          factor={3.4}
          saturation={0.1}
          fade
          speed={animated ? 0.25 : 0}
        />
      )}

      {/* Procedural HDR Image-Based Lighting (IBL) untuk refleksi realistis marmer, kuningan, & kolam */}
      <Environment resolution={tier === "low" ? 64 : 128} frames={1}>
        <Lightformer form="rect" intensity={2.4} color="#fff0d4" position={[24, 14, 18]} rotation={[0, -Math.PI / 2, 0]} scale={[44, 16, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#ffd8a0" position={[-24, 12, 22]} rotation={[0, Math.PI / 2, 0]} scale={[44, 16, 1]} />
        <Lightformer form="ring" intensity={2.0} color="#dce9fc" position={[0, 32, 16]} rotation={[Math.PI / 2, 0, 0]} scale={24} />
        <Lightformer form="rect" intensity={0.85} color="#8a785c" position={[0, -8, 16]} rotation={[-Math.PI / 2, 0, 0]} scale={[56, 76, 1]} />
        <Lightformer form="circle" intensity={1.7} color="#ffcf88" position={[0, 6.0, -10]} scale={6} />
      </Environment>

      <ambientLight ref={ambRef} color={lighting.ambientColor} intensity={lighting.ambientIntensity} />
      <hemisphereLight ref={hemiRef} args={[lighting.hemiSkyColor, lighting.hemiGroundColor, lighting.hemiIntensity]} />

      {/* Sumber Matahari Utama dengan Soft Shadow Frustum Luas (Pelataran + Fasad + Interior) */}
      <directionalLight
        ref={sunRef}
        position={lighting.sunPosition}
        color={lighting.sunColor}
        intensity={lighting.sunIntensity}
        castShadow={shadows}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={8}
        shadow-camera-far={165}
        shadow-camera-left={-44}
        shadow-camera-right={44}
        shadow-camera-top={44}
        shadow-camera-bottom={-44}
        shadow-bias={lighting.shadowBias}
        shadow-normalBias={0.05}
      />

      {/* Cahaya Pantul Langit & Marmer */}
      <directionalLight ref={fillRef} position={[18, 14, 28]} color={lighting.sunColor} intensity={lighting.sunIntensity * 0.26} />

      {/* Partikel Debu Cahaya Halus di dalam Ruang */}
      <DustMotes count={dustCount} opacity={lighting.dustOpacity} color={lighting.beamColor} animated={animated} />
    </group>
  );
}
