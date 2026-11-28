import type { AtmosphereControls, ComputedLightingState, ObligatoryPrayerKey } from "./types";
import { FALLBACK_PRAYER_MINUTES } from "./presets";

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const degToRad = (deg: number): number => (deg * Math.PI) / 180;

function parseHex(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const h = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

export interface PrayerTimesMinutes {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

interface LightingKeyframe {
  t: number; // menit lokal 0..1440
  phase: ComputedLightingState["phase"];
  phaseLabel: string;
  sunAzimuthDeg: number; // 0 = +X (Timur / jendela kanan), 90 = tengah, 180 = -X (Barat / jendela kiri)
  sunElevationDeg: number;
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
  exteriorLampIntensity: number;
  skyTopColor: string;
  skyMidColor: string;
  skyHorizonColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  environmentIntensity: number;
  exposure: number;
  dustOpacity: number;
  starsOpacity: number;
  cloudTint: string;
  waterTint: string;
}

function buildKeyframes(p: PrayerTimesMinutes): LightingKeyframe[] {
  const fajr = p.fajr;
  const sunrise = p.sunrise;
  const morning = sunrise + (p.dhuhr - sunrise) * 0.42;
  const dhuhr = p.dhuhr;
  const asr = p.asr;
  const lateAsr = asr + (p.maghrib - asr) * 0.62;
  const maghrib = p.maghrib;
  const isha = p.isha;

  const nightFrame = (t: number): LightingKeyframe => ({
    t,
    phase: "isha",
    phaseLabel: "Isya · Malam Tenang",
    sunAzimuthDeg: 210,
    sunElevationDeg: 20,
    sunColor: "#6384b8",
    sunIntensity: 0.16,
    ambientColor: "#1d2738",
    ambientIntensity: 0.32,
    hemiSkyColor: "#253959",
    hemiGroundColor: "#2a2015",
    hemiIntensity: 0.36,
    windowGlowColor: "#1a2b4a",
    windowGlowIntensity: 0.42,
    beamColor: "#6e8bb8",
    beamOpacity: 0.015,
    chandelierGlow: 2.35,
    chandelierLightIntensity: 26,
    mihrabLightIntensity: 8.5,
    exteriorLampIntensity: 1.0,
    skyTopColor: "#040812",
    skyMidColor: "#0b1629",
    skyHorizonColor: "#152640",
    fogColor: "#0d1524",
    fogNear: 38,
    fogFar: 135,
    environmentIntensity: 0.44,
    exposure: 0.98,
    dustOpacity: 0.14,
    starsOpacity: 0.95,
    cloudTint: "#1a2942",
    waterTint: "#111b2a",
  });

  return [
    nightFrame(0),
    nightFrame(Math.max(60, fajr - 55)),
    {
      // Subuh — blue-hour tenang + horizon keemasan tipis
      t: fajr,
      phase: "fajr",
      phaseLabel: "Subuh · Fajar Shadiq",
      sunAzimuthDeg: 18,
      sunElevationDeg: 14,
      sunColor: "#9ec0eb",
      sunIntensity: 0.58,
      ambientColor: "#334766",
      ambientIntensity: 0.48,
      hemiSkyColor: "#5376a6",
      hemiGroundColor: "#3b3227",
      hemiIntensity: 0.52,
      windowGlowColor: "#85a8d4",
      windowGlowIntensity: 1.15,
      beamColor: "#9cc0eb",
      beamOpacity: 0.085,
      chandelierGlow: 1.55,
      chandelierLightIntensity: 16,
      mihrabLightIntensity: 6.0,
      exteriorLampIntensity: 0.72,
      skyTopColor: "#0e1d38",
      skyMidColor: "#2b4670",
      skyHorizonColor: "#b8967c",
      fogColor: "#2b3950",
      fogNear: 42,
      fogFar: 145,
      environmentIntensity: 0.65,
      exposure: 1.0,
      dustOpacity: 0.26,
      starsOpacity: 0.35,
      cloudTint: "#99878f",
      waterTint: "#203044",
    },
    {
      // Terbit — cahaya pagi lembut menyapa lantai marmer & pelataran
      t: sunrise,
      phase: "sunrise",
      phaseLabel: "Syuruq · Terbit Matahari",
      sunAzimuthDeg: 26,
      sunElevationDeg: 22,
      sunColor: "#ffd29b",
      sunIntensity: 2.25,
      ambientColor: "#a89580",
      ambientIntensity: 0.56,
      hemiSkyColor: "#d9c6b0",
      hemiGroundColor: "#5c4d3c",
      hemiIntensity: 0.75,
      windowGlowColor: "#ffe4bc",
      windowGlowIntensity: 2.1,
      beamColor: "#ffdca8",
      beamOpacity: 0.24,
      chandelierGlow: 0.65,
      chandelierLightIntensity: 6.0,
      mihrabLightIntensity: 3.2,
      exteriorLampIntensity: 0.35,
      skyTopColor: "#35669c",
      skyMidColor: "#86a8c6",
      skyHorizonColor: "#f7cb94",
      fogColor: "#dbc7ae",
      fogNear: 52,
      fogFar: 168,
      environmentIntensity: 0.94,
      exposure: 1.06,
      dustOpacity: 0.42,
      starsOpacity: 0.0,
      cloudTint: "#fce3c2",
      waterTint: "#3a4d5c",
    },
    {
      // Dhuha / Pagi cerah — langit biru jernih & cahaya hangat
      t: morning,
      phase: "sunrise",
      phaseLabel: "Dhuha · Pagi Cerah",
      sunAzimuthDeg: 42,
      sunElevationDeg: 38,
      sunColor: "#fff1d6",
      sunIntensity: 2.95,
      ambientColor: "#c9bea9",
      ambientIntensity: 0.64,
      hemiSkyColor: "#d4e4f7",
      hemiGroundColor: "#756550",
      hemiIntensity: 0.88,
      windowGlowColor: "#fff7e8",
      windowGlowIntensity: 2.55,
      beamColor: "#fff0d1",
      beamOpacity: 0.26,
      chandelierGlow: 0.42,
      chandelierLightIntensity: 4.0,
      mihrabLightIntensity: 2.4,
      exteriorLampIntensity: 0.14,
      skyTopColor: "#2d6cb5",
      skyMidColor: "#7eb0de",
      skyHorizonColor: "#f2ebd9",
      fogColor: "#e8dfd0",
      fogNear: 58,
      fogFar: 185,
      environmentIntensity: 1.08,
      exposure: 1.08,
      dustOpacity: 0.45,
      starsOpacity: 0.0,
      cloudTint: "#ffffff",
      waterTint: "#415d73",
    },
    {
      // Dzuhur — terang siang alami dengan sorot matahari miring masuk jendela mengenai lantai marmer & karpet
      t: dhuhr,
      phase: "dhuhr",
      phaseLabel: "Dzuhur · Tengah Hari",
      sunAzimuthDeg: 48,
      sunElevationDeg: 48,
      sunColor: "#fff6e6",
      sunIntensity: 3.3,
      ambientColor: "#d6cebe",
      ambientIntensity: 0.68,
      hemiSkyColor: "#dcebff",
      hemiGroundColor: "#80715b",
      hemiIntensity: 0.94,
      windowGlowColor: "#fffbf2",
      windowGlowIntensity: 2.75,
      beamColor: "#fff4dd",
      beamOpacity: 0.25,
      chandelierGlow: 0.3,
      chandelierLightIntensity: 3.0,
      mihrabLightIntensity: 2.2,
      exteriorLampIntensity: 0.08,
      skyTopColor: "#2466b8",
      skyMidColor: "#7bb2e3",
      skyHorizonColor: "#f5f1e6",
      fogColor: "#ede6da",
      fogNear: 64,
      fogFar: 195,
      environmentIntensity: 1.16,
      exposure: 1.09,
      dustOpacity: 0.38,
      starsOpacity: 0.0,
      cloudTint: "#ffffff",
      waterTint: "#3c5e78",
    },
    {
      // Ashar — cahaya keemasan sore menyapu arkade barat menuju pelataran & kubah (tepat seperti gambar referensi!)
      t: asr,
      phase: "asr",
      phaseLabel: "Ashar · Cahaya Keemasan",
      sunAzimuthDeg: 148,
      sunElevationDeg: 24,
      sunColor: "#ffd18c",
      sunIntensity: 3.05,
      ambientColor: "#c4aa8b",
      ambientIntensity: 0.6,
      hemiSkyColor: "#c8d8eb",
      hemiGroundColor: "#785e40",
      hemiIntensity: 0.82,
      windowGlowColor: "#ffdfb0",
      windowGlowIntensity: 2.45,
      beamColor: "#ffd699",
      beamOpacity: 0.29,
      chandelierGlow: 1.25,
      chandelierLightIntensity: 12.0,
      mihrabLightIntensity: 4.5,
      exteriorLampIntensity: 0.45,
      skyTopColor: "#3368a3",
      skyMidColor: "#92b3cc",
      skyHorizonColor: "#fae0b4",
      fogColor: "#e6cfa8",
      fogNear: 54,
      fogFar: 175,
      environmentIntensity: 1.02,
      exposure: 1.07,
      dustOpacity: 0.48,
      starsOpacity: 0.0,
      cloudTint: "#ffe7c2",
      waterTint: "#4a5661",
    },
    {
      // Menjelang Maghrib — golden hour dramatis menyala di gerbang, arkade, dan kolam refleksi
      t: lateAsr,
      phase: "asr",
      phaseLabel: "Golden Hour · Menjelang Maghrib",
      sunAzimuthDeg: 158,
      sunElevationDeg: 16,
      sunColor: "#ffb86c",
      sunIntensity: 2.35,
      ambientColor: "#9c7c60",
      ambientIntensity: 0.52,
      hemiSkyColor: "#b89582",
      hemiGroundColor: "#57402c",
      hemiIntensity: 0.68,
      windowGlowColor: "#ffc480",
      windowGlowIntensity: 2.0,
      beamColor: "#ffc078",
      beamOpacity: 0.26,
      chandelierGlow: 1.75,
      chandelierLightIntensity: 17.0,
      mihrabLightIntensity: 6.0,
      exteriorLampIntensity: 0.72,
      skyTopColor: "#264778",
      skyMidColor: "#8f8394",
      skyHorizonColor: "#f7b572",
      fogColor: "#ba9476",
      fogNear: 46,
      fogFar: 155,
      environmentIntensity: 0.84,
      exposure: 1.04,
      dustOpacity: 0.44,
      starsOpacity: 0.08,
      cloudTint: "#ffc88c",
      waterTint: "#3c434d",
    },
    {
      // Maghrib — senja amber hangat + lampu arsitektur masjid & lentera bersinar penuh
      t: maghrib,
      phase: "maghrib",
      phaseLabel: "Maghrib · Senja Hangat",
      sunAzimuthDeg: 166,
      sunElevationDeg: 9,
      sunColor: "#f08c4f",
      sunIntensity: 1.05,
      ambientColor: "#5c4740",
      ambientIntensity: 0.44,
      hemiSkyColor: "#75545e",
      hemiGroundColor: "#422f20",
      hemiIntensity: 0.54,
      windowGlowColor: "#e68e55",
      windowGlowIntensity: 1.2,
      beamColor: "#f29c5c",
      beamOpacity: 0.12,
      chandelierGlow: 2.15,
      chandelierLightIntensity: 22.0,
      mihrabLightIntensity: 7.8,
      exteriorLampIntensity: 0.92,
      skyTopColor: "#141e3b",
      skyMidColor: "#5c3f57",
      skyHorizonColor: "#df7e49",
      fogColor: "#453330",
      fogNear: 42,
      fogFar: 145,
      environmentIntensity: 0.6,
      exposure: 1.0,
      dustOpacity: 0.28,
      starsOpacity: 0.42,
      cloudTint: "#e38c5e",
      waterTint: "#272733",
    },
    {
      // Isya — malam khusyuk hangat dari lampu gantung kuningan & iluminasi arsitektur eksterior
      t: isha,
      phase: "isha",
      phaseLabel: "Isya · Malam Tenang",
      sunAzimuthDeg: 200,
      sunElevationDeg: 18,
      sunColor: "#6384b8",
      sunIntensity: 0.22,
      ambientColor: "#1f2a3d",
      ambientIntensity: 0.36,
      hemiSkyColor: "#253959",
      hemiGroundColor: "#2f2316",
      hemiIntensity: 0.4,
      windowGlowColor: "#1a2b4a",
      windowGlowIntensity: 0.48,
      beamColor: "#6e8bb8",
      beamOpacity: 0.015,
      chandelierGlow: 2.4,
      chandelierLightIntensity: 26.0,
      mihrabLightIntensity: 8.5,
      exteriorLampIntensity: 1.0,
      skyTopColor: "#040812",
      skyMidColor: "#0b1629",
      skyHorizonColor: "#152640",
      fogColor: "#0d1524",
      fogNear: 38,
      fogFar: 135,
      environmentIntensity: 0.44,
      exposure: 0.98,
      dustOpacity: 0.14,
      starsOpacity: 0.95,
      cloudTint: "#1a2942",
      waterTint: "#111b2a",
    },
    nightFrame(1440),
  ];
}

const WARM_RGB: [number, number, number] = [255, 184, 112];
const COOL_RGB: [number, number, number] = [156, 198, 255];

function lerpHex(hexA: string, hexB: string, t: number, warmthShift = 0): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  let r = lerp(r1, r2, t);
  let g = lerp(g1, g2, t);
  let b = lerp(b1, b2, t);
  if (warmthShift > 0.001) {
    const k = Math.min(0.35, warmthShift * 0.26);
    r = lerp(r, WARM_RGB[0], k);
    g = lerp(g, WARM_RGB[1], k);
    b = lerp(b, WARM_RGB[2], k);
  } else if (warmthShift < -0.001) {
    const k = Math.min(0.35, -warmthShift * 0.26);
    r = lerp(r, COOL_RGB[0], k);
    g = lerp(g, COOL_RGB[1], k);
    b = lerp(b, COOL_RGB[2], k);
  }
  return toHex(r, g, b);
}

/**
 * Menghitung seluruh parameter pencahayaan real-time interior masjid berdasarkan:
 * - `timeMinutes` (0..1440),
 * - jadwal sholat lokal aktual (`prayerTimes`), dan
 * - kontrol panel Atmosfer (`controls`).
 */
export function computeMosqueLighting(
  timeMinutes: number,
  prayerTimes: Partial<PrayerTimesMinutes> | null,
  controls: AtmosphereControls,
): ComputedLightingState {
  const schedule: PrayerTimesMinutes = {
    fajr: prayerTimes?.fajr ?? FALLBACK_PRAYER_MINUTES.fajr,
    sunrise: prayerTimes?.sunrise ?? FALLBACK_PRAYER_MINUTES.sunrise,
    dhuhr: prayerTimes?.dhuhr ?? FALLBACK_PRAYER_MINUTES.dhuhr,
    asr: prayerTimes?.asr ?? FALLBACK_PRAYER_MINUTES.asr,
    maghrib: prayerTimes?.maghrib ?? FALLBACK_PRAYER_MINUTES.maghrib,
    isha: prayerTimes?.isha ?? FALLBACK_PRAYER_MINUTES.isha,
  };

  const t = ((timeMinutes % 1440) + 1440) % 1440;
  const frames = buildKeyframes(schedule);

  let a = frames[0]!;
  let b = frames[frames.length - 1]!;
  for (let i = 0; i < frames.length - 1; i++) {
    const cur = frames[i]!;
    const next = frames[i + 1]!;
    if (t >= cur.t && t <= next.t) {
      a = cur;
      b = next;
      break;
    }
  }

  const span = Math.max(1, b.t - a.t);
  const rawAlpha = clamp((t - a.t) / span, 0, 1);
  // Smoothstep untuk transisi yang halus tanpa patah di setiap batas waktu sholat
  const alpha = rawAlpha * rawAlpha * (3 - 2 * rawAlpha);

  const azDeg = lerp(a.sunAzimuthDeg, b.sunAzimuthDeg, alpha);
  const elDeg = lerp(a.sunElevationDeg, b.sunElevationDeg, alpha);
  const azRad = degToRad(azDeg);
  const elRad = degToRad(elDeg);

  // Matahari bergerak dari Timur (+X) melintasi puncak ke Barat (-X) dengan sudut sinematik
  const sunDist = 72;
  const sunX = Math.cos(azRad) * Math.cos(elRad) * sunDist;
  const sunY = Math.max(7.5, Math.sin(elRad) * sunDist);
  const sunZ = 18.0 + Math.cos(azRad * 0.5) * 14.0;

  // Vektor arah berkas cahaya masuk ke interior
  const len = Math.hypot(sunX, sunY, sunZ) || 1;
  const beamDirection: [number, number, number] = [-sunX / len, -sunY / len, -sunZ / len];

  const warmth = clamp(controls.warmth, -1, 1);
  const lightMul = clamp(controls.lightingIntensity, 0.35, 2.0);
  const sunMul = clamp(controls.sunIntensity, 0, 2.2);
  const envMul = clamp(controls.environmentBrightness, 0.2, 2.0);
  const extMul = clamp(controls.exteriorBrightness, 0.2, 2.2);
  const ambMul = clamp(controls.ambientLighting, 0.25, 2.0);
  const fogFactor = clamp(controls.fogDensity, 0, 1);

  const baseFogNear = lerp(a.fogNear, b.fogNear, alpha);
  const baseFogFar = lerp(a.fogFar, b.fogFar, alpha);
  // Makin tinggi fogDensity, makin dekat fogFar
  const fogNear = lerp(baseFogNear + 14, Math.max(8, baseFogNear - 8), fogFactor);
  const fogFar = lerp(baseFogFar + 46, Math.max(28, baseFogFar - 20), fogFactor);

  const activeFrame = alpha < 0.5 ? a : b;
  const isNight = t < schedule.fajr - 12 || t >= schedule.isha - 12;

  return {
    phase: activeFrame.phase,
    phaseLabel: activeFrame.phaseLabel,
    isNight,
    sunPosition: [sunX, sunY, sunZ],
    beamDirection,
    sunColor: lerpHex(a.sunColor, b.sunColor, alpha, warmth),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, alpha) * sunMul * lightMul,
    ambientColor: lerpHex(a.ambientColor, b.ambientColor, alpha, warmth * 0.6),
    ambientIntensity: lerp(a.ambientIntensity, b.ambientIntensity, alpha) * ambMul * lightMul,
    hemiSkyColor: lerpHex(a.hemiSkyColor, b.hemiSkyColor, alpha, warmth * 0.5),
    hemiGroundColor: lerpHex(a.hemiGroundColor, b.hemiGroundColor, alpha, warmth * 0.4),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, alpha) * ambMul * lightMul,
    windowGlowColor: lerpHex(a.windowGlowColor, b.windowGlowColor, alpha, warmth * 0.7),
    windowGlowIntensity: lerp(a.windowGlowIntensity, b.windowGlowIntensity, alpha) * extMul,
    beamColor: lerpHex(a.beamColor, b.beamColor, alpha, warmth * 0.8),
    beamOpacity: clamp(lerp(a.beamOpacity, b.beamOpacity, alpha) * sunMul * (0.55 + fogFactor * 0.9), 0, 0.42),
    chandelierGlow: lerp(a.chandelierGlow, b.chandelierGlow, alpha) * lightMul,
    chandelierLightIntensity: lerp(a.chandelierLightIntensity, b.chandelierLightIntensity, alpha) * lightMul,
    mihrabLightIntensity: lerp(a.mihrabLightIntensity, b.mihrabLightIntensity, alpha) * lightMul,
    exteriorLampIntensity: lerp(a.exteriorLampIntensity, b.exteriorLampIntensity, alpha) * lightMul,
    skyTopColor: lerpHex(a.skyTopColor, b.skyTopColor, alpha, warmth * 0.2),
    skyMidColor: lerpHex(a.skyMidColor, b.skyMidColor, alpha, warmth * 0.4),
    skyHorizonColor: lerpHex(a.skyHorizonColor, b.skyHorizonColor, alpha, warmth * 0.7),
    fogColor: lerpHex(a.fogColor, b.fogColor, alpha, warmth * 0.45),
    fogNear,
    fogFar,
    environmentIntensity: lerp(a.environmentIntensity, b.environmentIntensity, alpha) * envMul,
    exposure: clamp(lerp(a.exposure, b.exposure, alpha) * (0.86 + lightMul * 0.14), 0.72, 1.38),
    shadowBias: -0.00035,
    dustOpacity: clamp(lerp(a.dustOpacity, b.dustOpacity, alpha) * (0.6 + fogFactor * 0.8), 0.04, 0.65),
    starsOpacity: lerp(a.starsOpacity, b.starsOpacity, alpha),
    cloudTint: lerpHex(a.cloudTint, b.cloudTint, alpha, warmth * 0.5),
    waterTint: lerpHex(a.waterTint, b.waterTint, alpha, warmth * 0.3),
  };
}

/** Menentukan waktu sholat wajib yang bersesuaian dengan menit simulasi saat ini. */
export function resolveActivePrayerFromMinutes(
  timeMinutes: number,
  prayerTimes: Partial<PrayerTimesMinutes> | null,
): ObligatoryPrayerKey {
  const p = {
    fajr: prayerTimes?.fajr ?? FALLBACK_PRAYER_MINUTES.fajr,
    dhuhr: prayerTimes?.dhuhr ?? FALLBACK_PRAYER_MINUTES.dhuhr,
    asr: prayerTimes?.asr ?? FALLBACK_PRAYER_MINUTES.asr,
    maghrib: prayerTimes?.maghrib ?? FALLBACK_PRAYER_MINUTES.maghrib,
    isha: prayerTimes?.isha ?? FALLBACK_PRAYER_MINUTES.isha,
  };
  const t = ((timeMinutes % 1440) + 1440) % 1440;
  if (t >= p.isha || t < p.fajr) return "isha";
  if (t >= p.maghrib) return "maghrib";
  if (t >= p.asr) return "asr";
  if (t >= p.dhuhr) return "dhuhr";
  return "fajr";
}

export function formatClockMinutes(minutes: number): string {
  const norm = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
