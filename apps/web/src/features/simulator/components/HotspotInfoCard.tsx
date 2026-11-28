import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Camera, Compass, LogOut, X } from "lucide-react";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { HOTSPOT_MAP } from "@/three/mosque/presets";

/** Kartu informasi kontekstual elegan saat pengguna mengklik elemen arsitektur 3D masjid (Eksterior maupun Interior). */
export function HotspotInfoCard() {
  const selectedHotspot = useMosqueSimulator((s) => s.selectedHotspot);
  const setSelectedHotspot = useMosqueSimulator((s) => s.setSelectedHotspot);
  const setCameraPreset = useMosqueSimulator((s) => s.setCameraPreset);
  const setActivePanel = useMosqueSimulator((s) => s.setActivePanel);
  const enterMosque = useMosqueSimulator((s) => s.enterMosque);
  const exitToCourtyard = useMosqueSimulator((s) => s.exitToCourtyard);

  const info = selectedHotspot ? HOTSPOT_MAP[selectedHotspot] : null;

  return (
    <AnimatePresence>
      {info && (
        <motion.article
          key={info.id}
          initial={{ opacity: 0, x: -16, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -12, scale: 0.97 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          aria-label={`Detail arsitektur ${info.title}`}
          className="sim-glass pointer-events-auto w-full max-w-[340px] rounded-3xl p-4 text-[#f7f2e8] shadow-2xl sm:p-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block rounded-full border border-[#d4b26a]/35 bg-[#d4b26a]/14 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.16em] text-[#ecd198] uppercase">
                {info.category}
              </span>
              <h3 className="mt-2 text-base font-bold text-[#faf6ed]">{info.title}</h3>
              <p lang="ar" className="font-arabic text-base leading-normal text-[#dfc07b]">
                {info.arabicTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedHotspot(null)}
              aria-label="Tutup informasi objek"
              className="inline-flex size-8 items-center justify-center rounded-full text-[#dfd4be]/75 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#ece3d1]/90">{info.summary}</p>
          <p className="mt-2 rounded-xl bg-black/25 p-2.5 text-[11px] leading-relaxed text-[#dfd4be]/80">
            {info.architecturalNote}
          </p>

          <div className="mt-3.5 flex items-center gap-2">
            {info.id === "ext-portal" ? (
              <button
                type="button"
                onClick={enterMosque}
                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#ebd7a9] to-[#cfa85e] px-3 text-xs font-semibold text-[#12171d]"
              >
                <span>Masuk ke Dalam Masjid</span>
                <ArrowRight className="size-3.5" aria-hidden />
              </button>
            ) : info.id === "entrance" ? (
              <button
                type="button"
                onClick={exitToCourtyard}
                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#ebd7a9] to-[#cfa85e] px-3 text-xs font-semibold text-[#12171d]"
              >
                <LogOut className="size-3.5" aria-hidden />
                <span>Keluar ke Pelataran</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCameraPreset(info.cameraPreset)}
                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#ebd7a9] to-[#cfa85e] px-3 text-xs font-semibold text-[#12171d]"
              >
                <Camera className="size-3.5" aria-hidden /> Fokus Kamera
              </button>
            )}
            {info.id === "qibla" && (
              <button
                type="button"
                onClick={() => setActivePanel("qibla")}
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#d4b26a]/45 bg-[#d4b26a]/15 px-3 text-xs font-medium text-[#f4e2b8]"
              >
                <Compass className="size-3.5" aria-hidden /> Kiblat 3D
              </button>
            )}
          </div>
        </motion.article>
      )}
    </AnimatePresence>
  );
}
