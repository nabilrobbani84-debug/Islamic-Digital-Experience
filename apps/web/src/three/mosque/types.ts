import type { PrayerKey } from "@nur/islamic-calculations";

export type SimulatorPanelId = "simulator" | "schedule" | "qibla" | "atmosphere";

export type MosqueZone = "exterior" | "interior";

export type ObligatoryPrayerKey = Exclude<PrayerKey, "sunrise">;

export type ExteriorCameraPresetId =
  | "ext-overview"
  | "ext-entrance"
  | "ext-courtyard"
  | "ext-dome"
  | "ext-minaret"
  | "ext-pool"
  | "ext-garden"
  | "ext-pavilion";

export type InteriorCameraPresetId =
  | "main-entrance"
  | "center-hall"
  | "mihrab-view"
  | "window-view"
  | "wide-architectural"
  | "prayer-hall"
  | "elevated-view";

export type CameraPresetId = ExteriorCameraPresetId | InteriorCameraPresetId;

export type CameraControlMode = "orbit" | "fps" | "guided";

export type AtmospherePresetId =
  | "morning"
  | "natural-daylight"
  | "golden-hour"
  | "sunset"
  | "night"
  | "calm-ambient"
  | "cinematic";

export type WorshipperPoseMode = "ambient" | "qiyam" | "ruku" | "sujud" | "tashahhud";

export type QualityTierOverride = "auto" | "high" | "medium" | "low";

export type HotspotId =
  | "mihrab"
  | "minbar"
  | "windows"
  | "chandeliers"
  | "carpet"
  | "entrance"
  | "qibla"
  | "dome"
  | "ext-dome"
  | "ext-minarets"
  | "ext-pool"
  | "ext-colonnade"
  | "ext-portal";

export interface AtmosphereControls {
  /** Pengali intensitas pencahayaan keseluruhan (0.4 .. 1.8). */
  lightingIntensity: number;
  /** Pergeseran kehangatan warna (-1 sejuk .. +1 hangat). */
  warmth: number;
  /** Intensitas cahaya matahari langsung (0 .. 2). */
  sunIntensity: number;
  /** Kecerahan IBL / environment interior & eksterior (0.3 .. 1.8). */
  environmentBrightness: number;
  /** Kekuatan / kedalaman bayangan (0.2 .. 1.5). */
  shadowIntensity: number;
  /** Kecerahan langit & jendela eksterior (0.2 .. 2). */
  exteriorBrightness: number;
  /** Kepadatan kabut atmosfer halus (0 .. 1). */
  fogDensity: number;
  /** Intensitas cahaya ambien & hemisphere (0.3 .. 1.8). */
  ambientLighting: number;
}

export interface CameraPresetDefinition {
  id: CameraPresetId;
  zone: MosqueZone;
  label: string;
  shortLabel: string;
  description: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface AtmospherePresetDefinition {
  id: AtmospherePresetId;
  label: string;
  description: string;
  suggestedTimeMinutes?: number;
  controls: AtmosphereControls;
}

export interface HotspotDefinition {
  id: HotspotId;
  zone: MosqueZone;
  title: string;
  arabicTitle: string;
  category: string;
  position: [number, number, number];
  cameraPreset: CameraPresetId;
  summary: string;
  architecturalNote: string;
}

export interface ComputedLightingState {
  phase: "fajr" | "sunrise" | "dhuhr" | "asr" | "maghrib" | "isha";
  phaseLabel: string;
  isNight: boolean;
  /** Posisi sumber matahari (unit scene). */
  sunPosition: [number, number, number];
  /** Arah berkas cahaya jendela yang ter-normalisasi. */
  beamDirection: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  windowGlowColor: string;
  windowGlowIntensity: number;
  beamColor: string;
  beamOpacity: number;
  chandelierGlow: number;
  chandelierLightIntensity: number;
  mihrabLightIntensity: number;
  /** Pencahayaan arsitektur eksterior (lampu sorot kubah, menara, arkade, & bangku) saat senja/malam. */
  exteriorLampIntensity: number;
  skyTopColor: string;
  skyMidColor: string;
  skyHorizonColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  environmentIntensity: number;
  exposure: number;
  shadowBias: number;
  dustOpacity: number;
  starsOpacity: number;
  cloudTint: string;
  waterTint: string;
}
