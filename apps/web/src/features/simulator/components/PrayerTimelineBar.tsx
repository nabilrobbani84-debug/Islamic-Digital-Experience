import { useState } from "react";
import { motion } from "framer-motion";
import { Camera, CloudSun, Compass, Moon, Radio, RotateCcw, Sun, Sunrise, Sunset } from "lucide-react";
import { OBLIGATORY_PRAYERS } from "@nur/islamic-calculations";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { PRAYER_LABELS } from "@/features/prayer/usePrayerTimes";
import { FALLBACK_PRAYER_MINUTES } from "@/three/mosque/presets";
import { computeMosqueLighting, formatClockMinutes, resolveActivePrayerFromMinutes } from "@/three/mosque/lighting-engine";
import type { ObligatoryPrayerKey } from "@/three/mosque/types";
import type { SimulatorPrayerData } from "../useSimulatorPrayerData";
import { CameraPresetsBar } from "./CameraPresetsBar";
import { cn } from "@/lib/cn";

interface PrayerTimelineBarProps {
  data: SimulatorPrayerData;
}

const PRAYER_ICONS: Record<ObligatoryPrayerKey, typeof Sun> = {
  fajr: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
};

/**
 * Bilah kontrol waktu sholat floating di bagian bawah layar:
 * - 5 penanda waktu sholat dengan jam hasil kalkulasi lokal aktual,
 * - Slider linimasa 24 jam interaktif yang menggerakkan matahari & atmosfer 3D secara halus,
 * - Tombol Siang/Malam, sinkronisasi Real-Time, dan panel preset kamera sinematik.
 */
export function PrayerTimelineBar({ data }: PrayerTimelineBarProps) {
  const timeMinutes = useMosqueSimulator((s) => s.timeMinutes);
  const isLiveTime = useMosqueSimulator((s) => s.isLiveTime);
  const atmosphere = useMosqueSimulator((s) => s.atmosphere);
  const selectPrayerTime = useMosqueSimulator((s) => s.selectPrayerTime);
  const setTimeMinutes = useMosqueSimulator((s) => s.setTimeMinutes);
  const toggleDayNight = useMosqueSimulator((s) => s.toggleDayNight);
  const setLiveTime = useMosqueSimulator((s) => s.setLiveTime);
  const resetCamera = useMosqueSimulator((s) => s.resetCamera);

  const [cameraBarOpen, setCameraBarOpen] = useState(false);

  const lighting = computeMosqueLighting(timeMinutes, data.prayerMinutes, atmosphere);
  const activePrayer = resolveActivePrayerFromMinutes(timeMinutes, data.prayerMinutes);

  const handlePrayerClick = (key: ObligatoryPrayerKey) => {
    const mins = data.prayerMinutes[key] ?? FALLBACK_PRAYER_MINUTES[key];
    // Untuk Dzuhur, geser sedikit 15 menit setelah masuk agar matahari tinggi sangat cerah;
    // untuk Ashar, geser 25 menit agar cahaya keemasan terasa optimal.
    const offset = key === "asr" ? 25 : key === "isha" ? 30 : 5;
    selectPrayerTime(key, mins + offset);
  };

  return (
    <div id="simulator-controls" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-3 safe-bottom sm:px-5 sm:pb-5">
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-2">
        {/* Panel Preset Kamera yang bisa dibuka/tutup dengan rapi */}
        <CameraPresetsBar open={cameraBarOpen} onClose={() => setCameraBarOpen(false)} />

        {/* Bilah Glassmorphism Utama Waktu Sholat & Linimasa */}
        <section
          aria-label="Simulasi waktu sholat dan pencahayaan"
          className="sim-glass pointer-events-auto w-full rounded-[26px] px-3 py-2.5 shadow-[0_20px_50px_-16px_rgb(0_0_0/0.65)] sm:px-5 sm:py-3"
        >
          {/* Baris 1: 5 Penanda Waktu Sholat + Aksi Cepat */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Pilih waktu sholat" className="grid flex-1 grid-cols-5 gap-1 sm:gap-1.5">
              {OBLIGATORY_PRAYERS.map((key) => {
                const active = activePrayer === key;
                const Icon = PRAYER_ICONS[key];
                const labelTime = data.today.times[key]?.label ?? "--:--";
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handlePrayerClick(key)}
                    className={cn(
                      "relative flex min-h-11 flex-col items-center justify-center rounded-2xl px-1.5 py-1.5 transition-colors sm:flex-row sm:gap-2 sm:px-3",
                      active ? "text-[#11171c]" : "text-[#ede5d5]/85 hover:bg-white/8 hover:text-[#fffaf0]",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="prayer-timeline-active"
                        className="absolute inset-0 rounded-2xl bg-gradient-to-b from-[#eedcb4] to-[#cfa95f] shadow-[0_4px_16px_rgb(207_169_95/0.38)]"
                        transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      />
                    )}
                    <Icon className="relative size-3.5 shrink-0 sm:size-4" aria-hidden />
                    <span className="relative flex flex-col items-center leading-tight sm:items-start">
                      <span className="text-[11px] font-semibold sm:text-xs">{PRAYER_LABELS[key]}</span>
                      <span className={cn("text-[10px] tabular-nums", active ? "text-[#11171c]/80" : "text-[#dfd4be]/65")}>
                        {labelTime}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Kontrol Cepat: Siang/Malam, Kamera, Reset */}
            <div className="hidden items-center gap-1.5 pl-1 md:flex">
              <button
                type="button"
                onClick={() => toggleDayNight((data.prayerMinutes.dhuhr ?? 720) - 65, (data.prayerMinutes.isha ?? 1160) + 45)}
                aria-label={lighting.isNight ? "Beralih ke mode siang" : "Beralih ke mode malam"}
                title={lighting.isNight ? "Mode Siang" : "Mode Malam"}
                className="inline-flex size-10 items-center justify-center rounded-2xl border border-[#e8d6a5]/20 bg-white/6 text-[#f2e8d5] transition-colors hover:border-[#d4b26a]/55 hover:bg-white/12"
              >
                {lighting.isNight ? <Sun className="size-4 text-[#ebd197]" /> : <Moon className="size-4 text-[#ebd197]" />}
              </button>
              <button
                type="button"
                aria-expanded={cameraBarOpen}
                onClick={() => setCameraBarOpen((o) => !o)}
                aria-label="Buka preset kamera"
                title="Sudut Kamera"
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-2xl border px-3 text-xs font-medium transition-colors",
                  cameraBarOpen
                    ? "border-[#d4b26a]/65 bg-[#d4b26a]/22 text-[#f6e6bf]"
                    : "border-[#e8d6a5]/20 bg-white/6 text-[#f2e8d5] hover:border-[#d4b26a]/55",
                )}
              >
                <Camera className="size-4 text-[#dfc07b]" aria-hidden />
                <span>Kamera</span>
              </button>
              <button
                type="button"
                onClick={resetCamera}
                aria-label="Reset kamera ke pintu utama"
                title="Reset Kamera"
                className="inline-flex size-10 items-center justify-center rounded-2xl border border-[#e8d6a5]/20 bg-white/6 text-[#f2e8d5] transition-colors hover:border-[#d4b26a]/55 hover:bg-white/12"
              >
                <RotateCcw className="size-4" />
              </button>
            </div>
          </div>

          {/* Baris 2: Linimasa Interaktif 24 Jam + Status Fase Cahaya + Kontrol Mobile */}
          <div className="mt-2.5 flex items-center gap-2.5 border-t border-white/10 pt-2">
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="font-mono text-xs font-semibold text-[#f5ead4] tabular-nums sm:text-sm">
                {formatClockMinutes(timeMinutes)}
              </span>
              <span className="hidden text-[11px] text-[#dfd4be]/75 sm:inline">· {lighting.phaseLabel}</span>
            </div>

            <div className="relative flex flex-1 items-center">
              <input
                type="range"
                min={0}
                max={1439}
                step={1}
                value={Math.round(timeMinutes)}
                onChange={(e) => setTimeMinutes(Number(e.target.value))}
                aria-label="Linimasa simulasi waktu 24 jam"
                className="sim-slider w-full cursor-pointer"
              />
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-pressed={isLiveTime}
                onClick={() => setLiveTime(!isLiveTime, data.localMinutesNow)}
                className={cn(
                  "inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors",
                  isLiveTime
                    ? "border-[#2fb488]/60 bg-[#087f5b]/35 text-[#c7f5e4]"
                    : "border-white/15 bg-white/5 text-[#dfd4be]/80 hover:text-[#fff9ed]",
                )}
                title="Sinkronkan cahaya masjid dengan waktu lokal saat ini"
              >
                <Radio className={cn("size-3", isLiveTime && "animate-pulse")} aria-hidden />
                <span>Real-Time</span>
              </button>

              {/* Tombol Siang/Malam & Kamera versi Mobile */}
              <button
                type="button"
                onClick={() => toggleDayNight((data.prayerMinutes.dhuhr ?? 720) - 65, (data.prayerMinutes.isha ?? 1160) + 45)}
                aria-label={lighting.isNight ? "Beralih ke mode siang" : "Beralih ke mode malam"}
                className="inline-flex size-8 items-center justify-center rounded-full border border-white/15 bg-white/6 text-[#f2e8d5] md:hidden"
              >
                {lighting.isNight ? <Sun className="size-3.5 text-[#ebd197]" /> : <Moon className="size-3.5 text-[#ebd197]" />}
              </button>
              <button
                type="button"
                aria-expanded={cameraBarOpen}
                onClick={() => setCameraBarOpen((o) => !o)}
                aria-label="Buka preset kamera"
                className={cn(
                  "inline-flex size-8 items-center justify-center rounded-full border md:hidden",
                  cameraBarOpen ? "border-[#d4b26a]/65 bg-[#d4b26a]/25 text-[#f6e6bf]" : "border-white/15 bg-white/6 text-[#f2e8d5]",
                )}
              >
                <Compass className="size-3.5 text-[#dfc07b]" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
