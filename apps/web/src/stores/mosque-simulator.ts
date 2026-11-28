import { create } from "zustand";
import { ATMOSPHERE_PRESET_MAP, CAMERA_PRESET_MAP, DEFAULT_ATMOSPHERE_CONTROLS } from "@/three/mosque/presets";
import type {
  AtmosphereControls,
  AtmospherePresetId,
  CameraControlMode,
  CameraPresetId,
  HotspotId,
  MosqueZone,
  ObligatoryPrayerKey,
  QualityTierOverride,
  SimulatorPanelId,
  WorshipperPoseMode,
} from "@/three/mosque/types";

export type PortalTransitionKind = "idle" | "entering" | "exiting";

export interface MosqueSimulatorState {
  activePanel: SimulatorPanelId;
  /** Zona aktif saat ini dalam satu dunia 3D terpadu (Eksterior Pelataran ↔ Interior Aula). */
  zone: MosqueZone;
  /** Transisi mulus menembus gerbang utama (bukan teleportasi). */
  portalTransition: PortalTransitionKind;
  /** Apakah kamera saat ini dekat gerbang utama sehingga prompt masuk/keluar kontekstual tampil. */
  nearEntrance: boolean;
  /** Status pintu gerbang utama (terbuka / tertutup). */
  doorsOpen: boolean;

  activePrayer: ObligatoryPrayerKey;
  /** Waktu simulasi dalam menit sejak 00:00 (0..1439). Default 16:15 Golden Hour sesuai referensi visual! */
  timeMinutes: number;
  isLiveTime: boolean;
  cameraPreset: CameraPresetId;
  cameraMode: CameraControlMode;
  cameraTransitionNonce: number;
  atmospherePreset: AtmospherePresetId | "custom";
  atmosphere: AtmosphereControls;
  worshipperPose: WorshipperPoseMode;
  selectedHotspot: HotspotId | null;
  hoveredHotspot: HotspotId | null;
  showQiblaOverlay: boolean;
  qualityOverride: QualityTierOverride;
  liveFps: number;
  loadingProgress: number;
  loadingStage: string;
  sceneReady: boolean;

  setActivePanel: (panel: SimulatorPanelId) => void;
  enterMosque: () => void;
  exitToCourtyard: () => void;
  setZoneDirect: (zone: MosqueZone) => void;
  setPortalTransition: (t: PortalTransitionKind) => void;
  setNearEntrance: (near: boolean) => void;
  setDoorsOpen: (open: boolean) => void;

  selectPrayerTime: (prayer: ObligatoryPrayerKey, minutes: number) => void;
  setTimeMinutes: (minutes: number) => void;
  toggleDayNight: (dayMinutes?: number, nightMinutes?: number) => void;
  setLiveTime: (live: boolean, currentMinutes?: number) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  resetCamera: () => void;
  setCameraMode: (mode: CameraControlMode) => void;
  applyAtmospherePreset: (presetId: AtmospherePresetId) => void;
  setAtmosphereControl: <K extends keyof AtmosphereControls>(key: K, value: AtmosphereControls[K]) => void;
  setWorshipperPose: (pose: WorshipperPoseMode) => void;
  setSelectedHotspot: (id: HotspotId | null) => void;
  setHoveredHotspot: (id: HotspotId | null) => void;
  setShowQiblaOverlay: (show: boolean) => void;
  setQualityOverride: (q: QualityTierOverride) => void;
  setLiveFps: (fps: number) => void;
  setLoadingState: (progress: number, stage: string, ready?: boolean) => void;
}

export const useMosqueSimulator = create<MosqueSimulatorState>((set) => ({
  activePanel: "simulator",
  zone: "exterior",
  portalTransition: "idle",
  nearEntrance: false,
  doorsOpen: true,

  activePrayer: "asr",
  // Default 16:15 Golden Hour — memancarkan sinar keemasan melintasi arkade & memantul di kolam refleksi sesuai gambar referensi
  timeMinutes: 16 * 60 + 15,
  isLiveTime: false,
  cameraPreset: "ext-overview",
  cameraMode: "orbit",
  cameraTransitionNonce: 0,
  atmospherePreset: "golden-hour",
  atmosphere: { ...DEFAULT_ATMOSPHERE_CONTROLS },
  worshipperPose: "ambient",
  selectedHotspot: null,
  hoveredHotspot: null,
  showQiblaOverlay: false,
  qualityOverride: "auto",
  liveFps: 60,
  loadingProgress: 0,
  loadingStage: "Menyiapkan kompleks masjid 3D…",
  sceneReady: false,

  setActivePanel: (panel) =>
    set((s) => {
      // Saat membuka Kiblat 3D dari luar, bantu arahkan masuk ke aula agar kompas lantai 3D langsung terlihat
      const shouldAutoEnter = panel === "qibla" && s.zone === "exterior";
      return {
        activePanel: panel,
        showQiblaOverlay: panel === "qibla" ? true : s.activePanel === "qibla" ? false : s.showQiblaOverlay,
        ...(shouldAutoEnter
          ? {
              zone: "interior" as const,
              doorsOpen: true,
              portalTransition: "entering" as const,
              cameraPreset: "elevated-view" as const,
              cameraTransitionNonce: s.cameraTransitionNonce + 1,
            }
          : {}),
      };
    }),

  enterMosque: () =>
    set((s) => ({
      zone: "interior",
      doorsOpen: true,
      portalTransition: "entering",
      cameraMode: s.cameraMode === "guided" ? "orbit" : s.cameraMode,
      cameraPreset: "main-entrance",
      selectedHotspot: null,
      cameraTransitionNonce: s.cameraTransitionNonce + 1,
    })),

  exitToCourtyard: () =>
    set((s) => ({
      zone: "exterior",
      doorsOpen: true,
      portalTransition: "exiting",
      cameraMode: s.cameraMode === "guided" ? "orbit" : s.cameraMode,
      cameraPreset: "ext-overview",
      selectedHotspot: null,
      cameraTransitionNonce: s.cameraTransitionNonce + 1,
    })),

  setZoneDirect: (zone) => set({ zone }),
  setPortalTransition: (portalTransition) => set({ portalTransition }),
  setNearEntrance: (nearEntrance) => set({ nearEntrance }),
  setDoorsOpen: (doorsOpen) => set({ doorsOpen }),

  selectPrayerTime: (prayer, minutes) =>
    set({
      activePrayer: prayer,
      timeMinutes: ((minutes % 1440) + 1440) % 1440,
      isLiveTime: false,
    }),

  setTimeMinutes: (minutes) =>
    set({
      timeMinutes: ((minutes % 1440) + 1440) % 1440,
      isLiveTime: false,
    }),

  toggleDayNight: (dayMinutes = 16 * 60 + 15, nightMinutes = 20 * 60 + 15) =>
    set((s) => {
      const currentlyNight = s.timeMinutes < 5 * 60 + 30 || s.timeMinutes >= 18 * 60 + 30;
      return {
        timeMinutes: currentlyNight ? dayMinutes : nightMinutes,
        activePrayer: currentlyNight ? "asr" : "isha",
        isLiveTime: false,
      };
    }),

  setLiveTime: (live, currentMinutes) =>
    set((s) => ({
      isLiveTime: live,
      timeMinutes: live && currentMinutes !== undefined ? ((currentMinutes % 1440) + 1440) % 1440 : s.timeMinutes,
    })),

  setCameraPreset: (preset) =>
    set((s) => {
      const def = CAMERA_PRESET_MAP[preset];
      const nextZone = def ? def.zone : s.zone;
      const crossing: PortalTransitionKind =
        nextZone !== s.zone ? (nextZone === "interior" ? "entering" : "exiting") : "idle";
      return {
        cameraPreset: preset,
        zone: nextZone,
        doorsOpen: crossing !== "idle" ? true : s.doorsOpen,
        portalTransition: crossing,
        cameraMode: s.cameraMode === "guided" ? "orbit" : s.cameraMode,
        cameraTransitionNonce: s.cameraTransitionNonce + 1,
      };
    }),

  resetCamera: () =>
    set((s) => ({
      cameraPreset: s.zone === "exterior" ? "ext-overview" : "main-entrance",
      cameraMode: "orbit",
      portalTransition: "idle",
      selectedHotspot: null,
      cameraTransitionNonce: s.cameraTransitionNonce + 1,
    })),

  setCameraMode: (mode) => set({ cameraMode: mode }),

  applyAtmospherePreset: (presetId) => {
    const preset = ATMOSPHERE_PRESET_MAP[presetId];
    set((s) => ({
      atmospherePreset: presetId,
      atmosphere: { ...preset.controls },
      timeMinutes: preset.suggestedTimeMinutes ?? s.timeMinutes,
      isLiveTime: preset.suggestedTimeMinutes !== undefined ? false : s.isLiveTime,
    }));
  },

  setAtmosphereControl: (key, value) =>
    set((s) => ({
      atmospherePreset: "custom",
      atmosphere: { ...s.atmosphere, [key]: value },
    })),

  setWorshipperPose: (worshipperPose) => set({ worshipperPose }),
  setSelectedHotspot: (selectedHotspot) => set({ selectedHotspot }),
  setHoveredHotspot: (hoveredHotspot) => set({ hoveredHotspot }),
  setShowQiblaOverlay: (showQiblaOverlay) => set({ showQiblaOverlay }),
  setQualityOverride: (qualityOverride) => set({ qualityOverride }),
  setLiveFps: (liveFps) => set({ liveFps }),
  setLoadingState: (loadingProgress, stage, ready) =>
    set((s) => ({
      loadingProgress,
      loadingStage: stage,
      sceneReady: ready ?? s.sceneReady,
    })),
}));
