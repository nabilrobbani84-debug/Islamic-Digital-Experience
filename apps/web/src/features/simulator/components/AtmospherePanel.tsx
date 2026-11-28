import { Gauge, SlidersHorizontal, Sparkles, Users, X } from "lucide-react";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { ATMOSPHERE_PRESETS } from "@/three/mosque/presets";
import type { AtmosphereControls, QualityTierOverride, WorshipperPoseMode } from "@/three/mosque/types";
import { cn } from "@/lib/cn";

interface AtmospherePanelProps {
  onClose: () => void;
}

const SLIDER_SPECS: readonly {
  key: keyof AtmosphereControls;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}[] = [
  { key: "lightingIntensity", label: "Intensitas Cahaya", min: 0.4, max: 1.8, step: 0.05, format: (v) => `${Math.round(v * 100)}%` },
  { key: "warmth", label: "Kehangatan Warna", min: -1, max: 1, step: 0.05, format: (v) => (v > 0.05 ? `+${Math.round(v * 100)}` : v < -0.05 ? `${Math.round(v * 100)}` : "Netral") },
  { key: "sunIntensity", label: "Intensitas Matahari", min: 0, max: 2, step: 0.05, format: (v) => `${Math.round(v * 100)}%` },
  { key: "environmentBrightness", label: "Kecerahan Ruang (IBL)", min: 0.3, max: 1.8, step: 0.05, format: (v) => `${Math.round(v * 100)}%` },
  { key: "shadowIntensity", label: "Intensitas Bayangan", min: 0.25, max: 1.4, step: 0.05, format: (v) => `${Math.round(v * 100)}%` },
  { key: "exteriorBrightness", label: "Cahaya Jendela & Langit", min: 0.25, max: 2, step: 0.05, format: (v) => `${Math.round(v * 100)}%` },
  { key: "fogDensity", label: "Kepadatan Kabut & Sinar", min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}%` },
  { key: "ambientLighting", label: "Cahaya Ambien", min: 0.35, max: 1.8, step: 0.05, format: (v) => `${Math.round(v * 100)}%` },
];

const POSE_OPTIONS: readonly { id: WorshipperPoseMode; label: string }[] = [
  { id: "ambient", label: "Alami" },
  { id: "qiyam", label: "Qiyam" },
  { id: "ruku", label: "Rukuk" },
  { id: "sujud", label: "Sujud" },
  { id: "tashahhud", label: "Duduk" },
];

const QUALITY_OPTIONS: readonly { id: QualityTierOverride; label: string }[] = [
  { id: "auto", label: "Otomatis" },
  { id: "high", label: "Tinggi" },
  { id: "medium", label: "Sedang" },
  { id: "low", label: "Rendah" },
];

/** Panel Atmosfer: 6 preset pencahayaan, 8 kontrol real-time WebGL, pose jamaah, dan tier performa adaptif. */
export function AtmospherePanel({ onClose }: AtmospherePanelProps) {
  const atmospherePreset = useMosqueSimulator((s) => s.atmospherePreset);
  const atmosphere = useMosqueSimulator((s) => s.atmosphere);
  const worshipperPose = useMosqueSimulator((s) => s.worshipperPose);
  const qualityOverride = useMosqueSimulator((s) => s.qualityOverride);
  const liveFps = useMosqueSimulator((s) => s.liveFps);

  const applyAtmospherePreset = useMosqueSimulator((s) => s.applyAtmospherePreset);
  const setAtmosphereControl = useMosqueSimulator((s) => s.setAtmosphereControl);
  const setWorshipperPose = useMosqueSimulator((s) => s.setWorshipperPose);
  const setQualityOverride = useMosqueSimulator((s) => s.setQualityOverride);

  return (
    <aside
      aria-label="Kontrol atmosfer dan pencahayaan 3D"
      className="sim-glass pointer-events-auto flex max-h-[calc(100dvh-13rem)] w-full flex-col overflow-hidden rounded-3xl text-[#f7f2e8] shadow-2xl sm:w-[375px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.22em] text-[#dfc07b] uppercase">Simulasi Atmosfer</p>
          <h2 className="mt-0.5 text-lg font-bold text-[#faf6ed]">Cahaya & Suasana Ruang</h2>
          <p className="mt-0.5 text-xs text-[#dfd4be]/75">Seluruh parameter terhubung langsung ke engine 3D.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel atmosfer"
          className="inline-flex size-8 items-center justify-center rounded-full text-[#dfd4be]/75 hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="scrollbar-none flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {/* 6 Preset Atmosfer */}
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#e8d6ad]">
            <Sparkles className="size-3.5" aria-hidden /> Preset Atmosfer
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {ATMOSPHERE_PRESETS.map((preset) => {
              const active = atmospherePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyAtmospherePreset(preset.id)}
                  title={preset.description}
                  className={cn(
                    "min-h-9 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                    active
                      ? "border-[#e0c079] bg-[#d4b26a]/25 text-[#faf0d7]"
                      : "border-white/10 bg-white/5 text-[#e6dcc8]/85 hover:border-white/25 hover:bg-white/10",
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 8 Slider Pencahayaan Real-Time */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/4 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#e8d6ad]">
            <SlidersHorizontal className="size-3.5" aria-hidden /> Kontrol Pencahayaan
          </p>
          {SLIDER_SPECS.map((spec) => {
            const val = atmosphere[spec.key];
            return (
              <label key={spec.key} className="block">
                <span className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-[#ece3d1]/90">{spec.label}</span>
                  <output className="font-mono text-[11px] text-[#e5c782] tabular-nums">{spec.format(val)}</output>
                </span>
                <input
                  type="range"
                  min={spec.min}
                  max={spec.max}
                  step={spec.step}
                  value={val}
                  onChange={(e) => setAtmosphereControl(spec.key, Number(e.target.value))}
                  className="sim-slider w-full cursor-pointer"
                />
              </label>
            );
          })}
        </div>

        {/* Formasi & Pose Jamaah */}
        <div className="rounded-2xl border border-white/10 bg-white/4 p-3.5">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#e8d6ad]">
            <Users className="size-3.5" aria-hidden /> Pose Jamaah di Shaf
          </p>
          <div className="grid grid-cols-5 gap-1">
            {POSE_OPTIONS.map((p) => {
              const active = worshipperPose === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setWorshipperPose(p.id)}
                  className={cn(
                    "min-h-8 rounded-xl border px-1.5 text-[11px] font-medium transition-colors",
                    active
                      ? "border-[#2fb488]/65 bg-[#087f5b]/35 text-[#ccf5e6]"
                      : "border-white/10 bg-white/5 text-[#dfd4be]/80 hover:text-white",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Kualitas Rendering & Telemetri FPS */}
        <div className="rounded-2xl border border-white/10 bg-white/4 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#e8d6ad]">
              <Gauge className="size-3.5" aria-hidden /> Kualitas Grafis 3D
            </p>
            <span className="rounded-full bg-black/30 px-2 py-0.5 font-mono text-[11px] text-[#9be8cc] tabular-nums">
              {liveFps} FPS
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {QUALITY_OPTIONS.map((q) => {
              const active = qualityOverride === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setQualityOverride(q.id)}
                  className={cn(
                    "min-h-8 rounded-xl border px-2 text-[11px] font-medium transition-colors",
                    active
                      ? "border-[#e0c079] bg-[#d4b26a]/25 text-[#faf0d7]"
                      : "border-white/10 bg-white/5 text-[#dfd4be]/80 hover:text-white",
                  )}
                >
                  {q.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
