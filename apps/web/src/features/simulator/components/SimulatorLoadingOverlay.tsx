import { AnimatePresence, motion } from "framer-motion";
import { NurMark } from "@/components/navigation/NurLogo";
import { useMosqueSimulator } from "@/stores/mosque-simulator";

/** Layar pemuatan arsitektural branded NUR yang merefleksikan progres aktual pembuatan tekstur & scene 3D. */
export function SimulatorLoadingOverlay({ enabled }: { enabled: boolean }) {
  const progress = useMosqueSimulator((s) => s.loadingProgress);
  const stage = useMosqueSimulator((s) => s.loadingStage);
  const sceneReady = useMosqueSimulator((s) => s.sceneReady);

  const visible = enabled && !sceneReady;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d141b] px-6 text-center"
        >
          <div className="nur-pattern pointer-events-none absolute inset-0 opacity-40" aria-hidden />
          <div className="relative flex flex-col items-center">
            <NurMark className="size-14 animate-[spin_18s_linear_infinite]" />
            <p className="mt-5 text-lg font-bold tracking-[0.34em] text-[#f5efe2]">NUR</p>
            <p className="mt-1 text-xs tracking-[0.2em] text-[#d6be89] uppercase">Islamic Digital Experience</p>
            <div className="mt-6 h-1.5 w-56 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0c7a57] via-[#d4b26a] to-[#f0ddb2] transition-[width] duration-300"
                style={{ width: `${Math.max(12, Math.min(100, progress))}%` }}
              />
            </div>
            <p className="mt-3 text-xs text-[#dfd4be]/80">{stage}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
