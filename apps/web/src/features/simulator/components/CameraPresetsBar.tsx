import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, Compass, DoorClosed, DoorOpen, Eye, Footprints, Landmark, Play, RotateCcw, X } from "lucide-react";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { EXTERIOR_CAMERA_PRESETS, INTERIOR_CAMERA_PRESETS } from "@/three/mosque/presets";
import type { CameraControlMode, MosqueZone } from "@/three/mosque/types";
import { cn } from "@/lib/cn";

interface CameraPresetsBarProps {
  open: boolean;
  onClose: () => void;
}

const CAMERA_MODES: readonly { id: CameraControlMode; label: string; icon: typeof Eye; hint: string }[] = [
  { id: "orbit", label: "Orbit", icon: Compass, hint: "Seret untuk putar, gulir untuk zoom" },
  { id: "fps", label: "Jalan (WASD)", icon: Footprints, hint: "Berjalan bebas melintasi pelataran hingga masuk ke dalam masjid" },
  { id: "guided", label: "Tur Otomatis", icon: Play, hint: "Kamera menjelajahi sudut arsitektur secara sinematik" },
];

/** Bar preset kamera terpadu Eksterior (8 sudut) & Interior (7 sudut), mode Orbit/FPS/Tur, kontrol pintu, dan Reset. */
export function CameraPresetsBar({ open, onClose }: CameraPresetsBarProps) {
  const zone = useMosqueSimulator((s) => s.zone);
  const cameraPreset = useMosqueSimulator((s) => s.cameraPreset);
  const cameraMode = useMosqueSimulator((s) => s.cameraMode);
  const doorsOpen = useMosqueSimulator((s) => s.doorsOpen);
  const setCameraPreset = useMosqueSimulator((s) => s.setCameraPreset);
  const setCameraMode = useMosqueSimulator((s) => s.setCameraMode);
  const setDoorsOpen = useMosqueSimulator((s) => s.setDoorsOpen);
  const resetCamera = useMosqueSimulator((s) => s.resetCamera);

  const [tabOverride, setTabOverride] = useState<MosqueZone | null>(null);
  const activeTab: MosqueZone = tabOverride ?? zone;
  const presets = activeTab === "exterior" ? EXTERIOR_CAMERA_PRESETS : INTERIOR_CAMERA_PRESETS;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          role="region"
          aria-label="Kontrol dan preset kamera 3D"
          className="sim-glass pointer-events-auto w-full rounded-3xl p-3 shadow-2xl sm:p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
            {/* Switcher Zona Kamera + Mode Navigasi */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-full border border-white/12 bg-black/25 p-0.5">
                <button
                  type="button"
                  aria-pressed={activeTab === "exterior"}
                  onClick={() => setTabOverride("exterior")}
                  className={cn(
                    "inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors",
                    activeTab === "exterior" ? "bg-[#d4b26a]/30 text-[#faf0d7]" : "text-[#dfd4be]/75 hover:text-white",
                  )}
                >
                  <Building2 className="size-3" aria-hidden /> Eksterior
                </button>
                <button
                  type="button"
                  aria-pressed={activeTab === "interior"}
                  onClick={() => setTabOverride("interior")}
                  className={cn(
                    "inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors",
                    activeTab === "interior" ? "bg-[#d4b26a]/30 text-[#faf0d7]" : "text-[#dfd4be]/75 hover:text-white",
                  )}
                >
                  <Landmark className="size-3" aria-hidden /> Interior
                </button>
              </div>

              {CAMERA_MODES.map((m) => {
                const active = cameraMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCameraMode(m.id)}
                    title={m.hint}
                    className={cn(
                      "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors",
                      active
                        ? "border-[#d4b26a]/70 bg-[#d4b26a]/22 text-[#f6e6bf]"
                        : "border-white/12 bg-white/5 text-[#e6dcc8]/80 hover:text-[#fff9ed]",
                    )}
                  >
                    <m.icon className="size-3.5" aria-hidden />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={doorsOpen}
                onClick={() => setDoorsOpen(!doorsOpen)}
                title={doorsOpen ? "Tutup daun pintu gerbang utama" : "Buka daun pintu gerbang utama"}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 text-xs text-[#ece3d1] hover:border-[#d4b26a]/50"
              >
                {doorsOpen ? <DoorOpen className="size-3.5 text-[#dfc07b]" aria-hidden /> : <DoorClosed className="size-3.5" aria-hidden />}
                <span className="hidden sm:inline">{doorsOpen ? "Pintu Terbuka" : "Pintu Tertutup"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTabOverride(null);
                  resetCamera();
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 text-xs text-[#ece3d1] hover:border-[#d4b26a]/50"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel kamera"
                className="inline-flex size-8 items-center justify-center rounded-full text-[#dfd4be]/75 hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          <div className={cn("grid grid-cols-2 gap-1.5 sm:grid-cols-4", activeTab === "exterior" ? "lg:grid-cols-8" : "lg:grid-cols-7")}>
            {presets.map((preset) => {
              const active = cameraPreset === preset.id && cameraMode !== "guided";
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTabOverride(null);
                    setCameraPreset(preset.id);
                  }}
                  title={preset.description}
                  className={cn(
                    "min-h-9 rounded-xl border px-2 py-1.5 text-center text-xs font-medium transition-colors",
                    active
                      ? "border-[#e0c079] bg-[#d4b26a]/25 text-[#faf0d7]"
                      : "border-white/10 bg-white/4 text-[#e5dbc7]/80 hover:border-white/25 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>

          {cameraMode === "fps" && (
            <p className="mt-2 text-[11px] text-[#e8d6a5]/85">
              Mode Jalan Kaki aktif: gunakan <kbd className="rounded bg-white/10 px-1">W</kbd> <kbd className="rounded bg-white/10 px-1">A</kbd>{" "}
              <kbd className="rounded bg-white/10 px-1">S</kbd> <kbd className="rounded bg-white/10 px-1">D</kbd> atau panah untuk melangkah dari pelataran menembus gerbang masuk ke aula masjid.
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
