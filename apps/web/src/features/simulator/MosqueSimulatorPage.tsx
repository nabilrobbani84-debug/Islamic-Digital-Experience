import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, BookOpen, DoorOpen, Info } from "lucide-react";
import { useNow } from "@/hooks/useNow";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useRenderTier } from "@/three/hooks/useRenderTier";
import { SceneBoundary } from "@/three/components/SceneBoundary";
import { LazyMosqueSimulatorScene } from "@/three/scenes";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { computeMosqueLighting } from "@/three/mosque/lighting-engine";
import { HOTSPOT_MAP } from "@/three/mosque/presets";
import { LocationDialog } from "@/features/prayer/components/LocationDialog";
import { useSimulatorPrayerData } from "./useSimulatorPrayerData";
import { SimulatorHeader } from "./components/SimulatorHeader";
import { PrayerTimelineBar } from "./components/PrayerTimelineBar";
import { PrayerSchedulePanel } from "./components/PrayerSchedulePanel";
import { QiblaPanel } from "./components/QiblaPanel";
import { AtmospherePanel } from "./components/AtmospherePanel";
import { HotspotInfoCard } from "./components/HotspotInfoCard";
import { ModulesDrawer } from "./components/ModulesDrawer";
import { SimulatorLoadingOverlay } from "./components/SimulatorLoadingOverlay";
import { MosqueInteriorFallback2D } from "./components/MosqueInteriorFallback2D";

/**
 * Pengalaman Utama NUR: Simulator Interior Masjid 3D Photorealistic Interaktif.
 * Layar penuh 100dvh dengan kontrol waktu sholat real-time, atmosfer dinamis,
 * kamera sinematik, interaksi arsitektur, dan visualisasi kiblat 3D.
 */
export default function MosqueSimulatorPage() {
  const now = useNow(1000);
  const data = useSimulatorPrayerData(now);
  const tier = useRenderTier();
  const reducedMotion = useReducedMotion();

  const activePanel = useMosqueSimulator((s) => s.activePanel);
  const zone = useMosqueSimulator((s) => s.zone);
  const nearEntrance = useMosqueSimulator((s) => s.nearEntrance);
  const portalTransition = useMosqueSimulator((s) => s.portalTransition);
  const setActivePanel = useMosqueSimulator((s) => s.setActivePanel);
  const enterMosque = useMosqueSimulator((s) => s.enterMosque);
  const exitToCourtyard = useMosqueSimulator((s) => s.exitToCourtyard);
  const timeMinutes = useMosqueSimulator((s) => s.timeMinutes);
  const isLiveTime = useMosqueSimulator((s) => s.isLiveTime);
  const atmosphere = useMosqueSimulator((s) => s.atmosphere);
  const hoveredHotspot = useMosqueSimulator((s) => s.hoveredHotspot);
  const selectedHotspot = useMosqueSimulator((s) => s.selectedHotspot);
  const setLoadingState = useMosqueSimulator((s) => s.setLoadingState);

  const [locationOpen, setLocationOpen] = useState(false);
  const [modulesOpen, setModulesOpen] = useState(false);

  // Sinkronisasi otomatis ke waktu lokal aktual saat mode Real-Time aktif
  useEffect(() => {
    if (!isLiveTime) return;
    useMosqueSimulator.setState({ timeMinutes: data.localMinutesNow });
  }, [isLiveTime, data.localMinutesNow]);

  // Jika mode 2D/fallback, jangan tampilkan layar loading 3D dan selesaikan transisi portal secara instan
  useEffect(() => {
    if (tier === "none") {
      setLoadingState(100, "Mode tampilan 2D aktif", true);
      if (portalTransition !== "idle") useMosqueSimulator.getState().setPortalTransition("idle");
    }
  }, [tier, portalTransition, setLoadingState]);

  const computedLighting = useMemo(
    () => computeMosqueLighting(timeMinutes, data.prayerMinutes, atmosphere),
    [timeMinutes, data.prayerMinutes, atmosphere],
  );

  const hoveredMeta = hoveredHotspot ? HOTSPOT_MAP[hoveredHotspot] : null;

  return (
    <div className="dark relative h-dvh w-full overflow-hidden bg-[#0e141c] text-[#f7f2e8] select-none">
      {/* Canvas 3D Interior Masjid Full-Screen */}
      <main id="main" className="relative h-full w-full">
        <SceneBoundary
          tier={tier}
          className="absolute inset-0 h-full w-full"
          label="Simulator Kompleks Masjid 3D Eksterior & Interior NUR"
          fallback={<MosqueInteriorFallback2D lighting={computedLighting} zone={zone} />}
        >
          {(active) =>
            tier !== "none" && (
              <LazyMosqueSimulatorScene
                detectedTier={tier}
                prayerTimes={data.prayerMinutes}
                qiblaBearing={data.qibla.bearing}
                reducedMotion={reducedMotion}
                active={active}
              />
            )
          }
        </SceneBoundary>

        {/* Vignette sinematik sangat tipis agar HUD tetap kontras di siang hari maupun malam */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(85%_85%_at_50%_48%,transparent_58%,rgb(8_12_18/0.42)_100%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0b1017]/55 to-transparent"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#0b1017]/65 to-transparent"
          aria-hidden
        />

        {/* Header Navigasi Floating */}
        <SimulatorHeader
          data={data}
          onOpenLocation={() => setLocationOpen(true)}
          onOpenModules={() => setModulesOpen(true)}
        />

        {/* Petunjuk Hover Objek Interaktif (tengah-atas) */}
        <AnimatePresence>
          {hoveredMeta && !selectedHotspot && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="pointer-events-none fixed top-[106px] left-1/2 z-30 -translate-x-1/2 lg:top-[82px]"
            >
              <div className="sim-glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-[#f6efe0] shadow-lg">
                <Info className="size-3.5 text-[#dfc07b]" aria-hidden />
                <span className="font-semibold">{hoveredMeta.title}</span>
                <span className="hidden text-[#dfd4be]/70 sm:inline">· Klik untuk detail</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Area Kiri: Detail Objek Arsitektur + Tautan Cepat Al-Qur'an & Transisi Masuk/Keluar Masjid */}
        <div className="pointer-events-none fixed top-[116px] left-3 z-30 flex max-w-[calc(100vw-1.5rem)] flex-col gap-2 sm:left-5 lg:top-[88px]">
          <HotspotInfoCard />

          {activePanel === "simulator" && !selectedHotspot && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2">
              {zone === "exterior" ? (
                <button
                  type="button"
                  onClick={enterMosque}
                  className="sim-glass inline-flex min-h-9 items-center gap-2 rounded-full border-[#d4b26a]/45 bg-[#121a22]/80 px-3.5 py-1.5 text-xs font-semibold text-[#f7e7c0] transition-colors hover:border-[#ebd39d] hover:bg-[#d4b26a]/25"
                >
                  <DoorOpen className="size-3.5 text-[#e6c67c]" aria-hidden />
                  <span>Masuk Masjid</span>
                  <ArrowRight className="size-3.5" aria-hidden />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={exitToCourtyard}
                  className="sim-glass inline-flex min-h-9 items-center gap-2 rounded-full border-[#d4b26a]/45 bg-[#121a22]/80 px-3.5 py-1.5 text-xs font-semibold text-[#f7e7c0] transition-colors hover:border-[#ebd39d] hover:bg-[#d4b26a]/25"
                >
                  <ArrowLeft className="size-3.5" aria-hidden />
                  <span>Keluar ke Pelataran</span>
                </button>
              )}

              <Link
                to="/quran"
                className="sim-glass hidden min-h-9 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#f5efe2] transition-colors hover:border-[#d4b26a]/55 sm:inline-flex"
              >
                <BookOpen className="size-3.5 text-[#dfc07b]" aria-hidden />
                <span>Baca Al-Qur'an</span>
              </Link>
            </div>
          )}
        </div>

        {/* Prompt Kontekstual Halus Saat Kamera Mendekati Gerbang Utama */}
        <AnimatePresence>
          {nearEntrance && portalTransition === "idle" && activePanel === "simulator" && !selectedHotspot && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.25 }}
              className="pointer-events-none fixed bottom-[152px] left-1/2 z-30 -translate-x-1/2 sm:bottom-[142px]"
            >
              <button
                type="button"
                onClick={zone === "exterior" ? enterMosque : exitToCourtyard}
                className="sim-glass pointer-events-auto inline-flex min-h-10 items-center gap-2 rounded-full border-[#e3c278]/60 px-4 py-2 text-xs font-semibold text-[#faf0d7] shadow-[0_8px_28px_rgb(0_0_0/0.5)] transition-transform hover:scale-[1.02]"
              >
                <DoorOpen className="size-4 text-[#ebd08f]" aria-hidden />
                <span>{zone === "exterior" ? "Gerbang Utama · Masuk ke Ruang Sholat" : "Gerbang Utama · Keluar ke Pelataran"}</span>
                {zone === "exterior" ? <ArrowRight className="size-3.5" aria-hidden /> : <ArrowLeft className="size-3.5" aria-hidden />}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Area Kanan: Panel Kontekstual (Jadwal Sholat / Kiblat 3D / Atmosfer) */}
        <div className="pointer-events-none fixed top-[112px] right-3 left-3 z-30 flex justify-end sm:left-auto sm:right-5 lg:top-[84px]">
          <AnimatePresence>
            {activePanel === "schedule" && (
              <motion.div
                key="panel-schedule"
                initial={{ opacity: 0, x: 20, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 16, scale: 0.98 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="w-full sm:w-auto"
              >
                <PrayerSchedulePanel
                  data={data}
                  now={now}
                  onOpenLocation={() => setLocationOpen(true)}
                  onClose={() => setActivePanel("simulator")}
                />
              </motion.div>
            )}

            {activePanel === "qibla" && (
              <motion.div
                key="panel-qibla"
                initial={{ opacity: 0, x: 20, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 16, scale: 0.98 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="w-full sm:w-auto"
              >
                <QiblaPanel
                  data={data}
                  onOpenLocation={() => setLocationOpen(true)}
                  onClose={() => setActivePanel("simulator")}
                />
              </motion.div>
            )}

            {activePanel === "atmosphere" && (
              <motion.div
                key="panel-atmosphere"
                initial={{ opacity: 0, x: 20, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 16, scale: 0.98 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="w-full sm:w-auto"
              >
                <AtmospherePanel onClose={() => setActivePanel("simulator")} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bilah Kontrol Waktu Sholat & Linimasa Floating di Bawah */}
        <PrayerTimelineBar data={data} />
      </main>

      {/* Dialog Lokasi (berbagi dengan seluruh aplikasi) & Drawer Ekosistem NUR */}
      <LocationDialog open={locationOpen} onClose={() => setLocationOpen(false)} />
      <ModulesDrawer open={modulesOpen} onClose={() => setModulesOpen(false)} />

      {/* Layar Pemuatan Branded NUR saat Scene 3D Inisialisasi */}
      <SimulatorLoadingOverlay enabled={tier !== "none"} />
    </div>
  );
}
