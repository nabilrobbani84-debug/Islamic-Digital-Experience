import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { ACESFilmicToneMapping, HalfFloatType, PCFSoftShadowMap, SRGBColorSpace, Vector2, WebGLRenderTarget } from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { RenderTier } from "@/lib/device";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { createMosqueMaterials } from "./materials";
import { computeMosqueLighting, type PrayerTimesMinutes } from "./lighting-engine";
import { MosqueShell } from "./architecture/MosqueShell";
import { ColumnsAndArches } from "./architecture/ColumnsAndArches";
import { ArchedWindows } from "./architecture/ArchedWindows";
import { MihrabAndMinbar } from "./architecture/MihrabAndMinbar";
import { Chandeliers } from "./architecture/Chandeliers";
import { MosqueHotspots } from "./architecture/MosqueHotspots";
import { ExteriorFacadeAndDome } from "./exterior/ExteriorFacadeAndDome";
import { Minarets } from "./exterior/Minarets";
import { CourtyardAndColonnade } from "./exterior/CourtyardAndColonnade";
import { ReflectivePool } from "./exterior/ReflectivePool";
import { ExteriorLandscape } from "./exterior/ExteriorLandscape";
import { OutdoorCrowd } from "./exterior/OutdoorCrowd";
import { MosqueLighting } from "./lighting/MosqueLighting";
import { WorshipperCrowd } from "./crowd/WorshipperCrowd";
import { MosqueCameraRig } from "./camera/MosqueCameraRig";
import { QiblaOverlay3D } from "./qibla/QiblaOverlay3D";

export interface MosqueSimulatorSceneProps {
  detectedTier: Exclude<RenderTier, "none">;
  prayerTimes: Partial<PrayerTimesMinutes> | null;
  qiblaBearing: number;
  reducedMotion: boolean;
  active: boolean;
}

/**
 * Pipeline post-processing halus khusus tier High.
 * Hanya di-mount saat aktif agar tidak mengambil alih render loop bawaan gl.render() di tier Medium/Low.
 */
function SubtlePostProcessing() {
  const { gl, scene, camera, size } = useThree();

  const { composer, target } = useMemo(() => {
    const isWebGL2 = gl.capabilities.isWebGL2;
    const rt = new WebGLRenderTarget(size.width, size.height, {
      type: HalfFloatType,
      samples: isWebGL2 ? 4 : 0,
    });
    const comp = new EffectComposer(gl, rt);
    comp.setPixelRatio(Math.min(gl.getPixelRatio(), 1.5));
    comp.setSize(size.width, size.height);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(new Vector2(size.width, size.height), 0.14, 0.38, 0.95);
    const outputPass = new OutputPass();
    comp.addPass(renderPass);
    comp.addPass(bloomPass);
    comp.addPass(outputPass);
    return { composer: comp, target: rt };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resize ditangani di useEffect
  }, [gl, scene, camera]);

  useEffect(() => {
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height]);

  useEffect(() => {
    return () => {
      composer.dispose();
      target.dispose();
    };
  }, [composer, target]);

  useFrame(() => {
    composer.render();
  }, 1);

  return null;
}

function FpsReporter() {
  const frames = useRef(0);
  const acc = useRef(0);
  const setLiveFps = useMosqueSimulator((s) => s.setLiveFps);

  useFrame((_, delta) => {
    frames.current += 1;
    acc.current += delta;
    if (acc.current >= 0.85) {
      const fps = Math.round(frames.current / acc.current);
      setLiveFps(Math.min(144, Math.max(1, fps)));
      frames.current = 0;
      acc.current = 0;
    }
  });
  return null;
}

function UnifiedMosqueWorld({
  effectiveTier,
  prayerTimes,
  qiblaBearing,
  reducedMotion,
  allowPostFx,
}: {
  effectiveTier: "high" | "medium" | "low";
  prayerTimes: Partial<PrayerTimesMinutes> | null;
  qiblaBearing: number;
  reducedMotion: boolean;
  allowPostFx: boolean;
}) {
  const timeMinutes = useMosqueSimulator((s) => s.timeMinutes);
  const atmosphere = useMosqueSimulator((s) => s.atmosphere);
  const worshipperPose = useMosqueSimulator((s) => s.worshipperPose);
  const showQiblaOverlay = useMosqueSimulator((s) => s.showQiblaOverlay);
  const zone = useMosqueSimulator((s) => s.zone);
  const setLoadingState = useMosqueSimulator((s) => s.setLoadingState);

  const materials = useMemo(() => createMosqueMaterials(effectiveTier), [effectiveTier]);

  useEffect(() => {
    setLoadingState(100, "Kompleks masjid siap dijelajahi", true);
    return () => {
      materials.dispose();
    };
  }, [materials, setLoadingState]);

  const lighting = useMemo(
    () => computeMosqueLighting(timeMinutes, prayerTimes, atmosphere),
    [timeMinutes, prayerTimes, atmosphere],
  );

  const shadows = effectiveTier !== "low";
  const segments = effectiveTier === "high" ? 48 : effectiveTier === "medium" ? 32 : 20;
  const animated = !reducedMotion;

  // LOD performa cerdas: saat di luar pada tier Low, tidak perlu merender crowd interior di balik dinding
  const showInteriorCrowd = zone === "interior" || effectiveTier !== "low";
  const showOutdoorCrowd = zone === "exterior" || effectiveTier !== "low";

  return (
    <>
      <MosqueLighting
        lighting={lighting}
        shadowIntensity={atmosphere.shadowIntensity}
        shadows={shadows}
        tier={effectiveTier}
        animated={animated}
      />

      {/* === EKSTERIOR, PELATARAN, KOLAM REFLEKSI, LANSKAP & 4 MENARA (SATU DUNIA KOORDINAT DENGAN INTERIOR!) === */}
      <ExteriorFacadeAndDome materials={materials} lighting={lighting} shadows={shadows} tier={effectiveTier} />
      <Minarets materials={materials} lighting={lighting} shadows={shadows} tier={effectiveTier} />
      <CourtyardAndColonnade materials={materials} lighting={lighting} shadows={shadows} tier={effectiveTier} />
      <ReflectivePool materials={materials} lighting={lighting} tier={effectiveTier} animated={animated} />
      <ExteriorLandscape materials={materials} shadows={shadows} tier={effectiveTier} animated={animated} />
      {showOutdoorCrowd && <OutdoorCrowd tier={effectiveTier} shadows={shadows && effectiveTier === "high"} animated={animated} />}

      {/* === INTERIOR AULA SHOLAT, KUBAH DALAM, MIHRAB, MIMBAR, LAMPU GANTUNG & JAMAAH === */}
      <MosqueShell materials={materials} lighting={lighting} shadows={shadows} segments={segments} />
      <ColumnsAndArches materials={materials} shadows={shadows} segments={segments} />
      <ArchedWindows materials={materials} lighting={lighting} shadows={shadows} tier={effectiveTier} />
      <MihrabAndMinbar materials={materials} lighting={lighting} shadows={shadows} />
      <Chandeliers materials={materials} lighting={lighting} tier={effectiveTier} />
      {showInteriorCrowd && <WorshipperCrowd poseMode={worshipperPose} tier={effectiveTier} shadows={shadows} animated={animated} />}
      <QiblaOverlay3D visible={showQiblaOverlay} bearing={qiblaBearing} animated={animated} />
      <MosqueHotspots />

      <MosqueCameraRig reducedMotion={reducedMotion} />
      <FpsReporter />
      {effectiveTier === "high" && !reducedMotion && allowPostFx && <SubtlePostProcessing />}
    </>
  );
}

/**
 * Scene Simulator Dunia Masjid 3D Terpadu (Eksterior Pelataran ↔ Gerbang Utama ↔ Interior Aula Sholat).
 */
export default function MosqueSimulatorScene({
  detectedTier,
  prayerTimes,
  qiblaBearing,
  reducedMotion,
  active,
}: MosqueSimulatorSceneProps) {
  const qualityOverride = useMosqueSimulator((s) => s.qualityOverride);
  const setLoadingState = useMosqueSimulator((s) => s.setLoadingState);
  const effectiveTier: "high" | "medium" | "low" = qualityOverride === "auto" ? detectedTier : qualityOverride;

  const maxDpr = effectiveTier === "high" ? 1.65 : effectiveTier === "medium" ? 1.25 : 1.0;
  const [dpr, setDpr] = useState(maxDpr);
  const [allowPostFx, setAllowPostFx] = useState(true);

  useEffect(() => {
    setDpr(maxDpr);
    setAllowPostFx(effectiveTier === "high");
  }, [maxDpr, effectiveTier]);

  useEffect(() => {
    setLoadingState(45, "Membangun tekstur PBR, kubah, menara & pelataran…", false);
  }, [setLoadingState]);

  return (
    <Canvas
      dpr={dpr}
      shadows={effectiveTier !== "low" ? "soft" : false}
      frameloop={active ? "always" : "never"}
      gl={{
        antialias: effectiveTier !== "low",
        powerPreference: "high-performance",
        alpha: false,
        stencil: false,
      }}
      camera={{ position: [-9.6, 3.25, 62.0], fov: 52, near: 0.15, far: 260 }}
      onCreated={({ gl }) => {
        gl.toneMapping = ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.06;
        gl.outputColorSpace = SRGBColorSpace;
        gl.shadowMap.type = PCFSoftShadowMap;
        setLoadingState(78, "Menyiapkan pencahayaan sinematik & kolam refleksi…", false);
      }}
      onPointerMissed={() => {
        if (useMosqueSimulator.getState().selectedHotspot !== null) {
          useMosqueSimulator.getState().setSelectedHotspot(null);
        }
      }}
      style={{ width: "100%", height: "100%", touchAction: "none" }}
    >
      <PerformanceMonitor
        bounds={() => (effectiveTier === "high" ? [40, 60] : [25, 45])}
        onDecline={() => {
          setDpr((cur) => Math.max(0.85, Number((cur - 0.2).toFixed(2))));
          setAllowPostFx(false);
        }}
        onIncline={() => setDpr((cur) => Math.min(maxDpr, Number((cur + 0.15).toFixed(2))))}
        flipflops={3}
        onFallback={() => {
          setDpr(1);
          setAllowPostFx(false);
        }}
      />
      <UnifiedMosqueWorld
        effectiveTier={effectiveTier}
        prayerTimes={prayerTimes}
        qiblaBearing={qiblaBearing}
        reducedMotion={reducedMotion}
        allowPostFx={allowPostFx}
      />
    </Canvas>
  );
}
