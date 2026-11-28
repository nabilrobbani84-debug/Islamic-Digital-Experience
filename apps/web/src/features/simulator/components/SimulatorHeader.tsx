import { Building2, Clock, Compass, Landmark, MapPin, Menu, SlidersHorizontal, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { NurMark } from "@/components/navigation/NurLogo";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { PRAYER_LABELS } from "@/features/prayer/usePrayerTimes";
import type { SimulatorPrayerData } from "../useSimulatorPrayerData";
import { cn } from "@/lib/cn";

interface SimulatorHeaderProps {
  data: SimulatorPrayerData;
  onOpenLocation: () => void;
  onOpenModules: () => void;
}

type TopNavKey = "exterior" | "interior" | "schedule" | "qibla" | "atmosphere";

const NAV_ITEMS: readonly { id: TopNavKey; label: string; mobileLabel: string; icon: typeof Landmark }[] = [
  { id: "exterior", label: "Eksterior", mobileLabel: "Eksterior", icon: Building2 },
  { id: "interior", label: "Interior", mobileLabel: "Interior", icon: Landmark },
  { id: "schedule", label: "Jadwal Sholat", mobileLabel: "Jadwal", icon: Clock },
  { id: "qibla", label: "Kiblat 3D", mobileLabel: "Kiblat", icon: Compass },
  { id: "atmosphere", label: "Atmosfer", mobileLabel: "Atmosfer", icon: SlidersHorizontal },
];

/** Header floating transparan terpadu: Eksterior ↔ Interior, Jadwal Sholat, Kiblat 3D, dan Atmosfer. */
export function SimulatorHeader({ data, onOpenLocation, onOpenModules }: SimulatorHeaderProps) {
  const activePanel = useMosqueSimulator((s) => s.activePanel);
  const zone = useMosqueSimulator((s) => s.zone);
  const setActivePanel = useMosqueSimulator((s) => s.setActivePanel);
  const enterMosque = useMosqueSimulator((s) => s.enterMosque);
  const exitToCourtyard = useMosqueSimulator((s) => s.exitToCourtyard);

  const activeNav: TopNavKey = activePanel === "simulator" ? zone : activePanel;

  const handleNavClick = (key: TopNavKey) => {
    if (key === "exterior") {
      setActivePanel("simulator");
      if (zone !== "exterior") exitToCourtyard();
      return;
    }
    if (key === "interior") {
      setActivePanel("simulator");
      if (zone !== "interior") enterMosque();
      return;
    }
    setActivePanel(activePanel === key ? "simulator" : key);
  };

  const currentPrayerLabel = data.next?.current
    ? PRAYER_LABELS[data.next.current]
    : data.next
      ? `Menuju ${PRAYER_LABELS[data.next.key]}`
      : "Waktu Sholat";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <a
        href="#simulator-controls"
        className="sr-only focus:not-sr-only focus:pointer-events-auto focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-emerald-nur focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ivory"
      >
        Lewati ke kontrol simulator
      </a>

      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2">
        {/* Kiri: Identitas NUR */}
        <div className="sim-glass pointer-events-auto flex items-center gap-2.5 rounded-2xl px-3 py-2 sm:px-3.5">
          <NurMark className="size-7 shrink-0 sm:size-8" />
          <div className="leading-tight">
            <h1 className="text-sm font-bold tracking-[0.26em] text-[#f8f4ea] sm:text-base">
              NUR
              <span className="sr-only"> — Islamic Digital Experience · Simulator Masjid 3D Eksterior & Interior</span>
            </h1>
            <p className="hidden text-[10px] tracking-[0.16em] text-[#dfd4be]/75 uppercase sm:block">
              Islamic Digital Experience
            </p>
          </div>
        </div>

        {/* Tengah: Navigasi Utama Terpadu (Desktop & Tablet Landscape) */}
        <nav
          aria-label="Navigasi simulator masjid"
          className="sim-glass pointer-events-auto hidden items-center gap-1 rounded-full p-1 lg:flex"
        >
          {NAV_ITEMS.map((tab) => {
            const active = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleNavClick(tab.id)}
                className={cn(
                  "relative inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors xl:px-3.5 xl:text-[13px]",
                  active ? "text-[#12171d]" : "text-[#ede5d4]/80 hover:text-[#faf6ed]",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sim-nav-pill"
                    className="absolute inset-0 rounded-full bg-gradient-to-b from-[#ead8ae] to-[#d0ae68] shadow-[0_2px_12px_rgb(212_178_106/0.35)]"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
                <tab.icon className="relative size-3.5 shrink-0" aria-hidden />
                <span className="relative whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Kanan: Lokasi, Jam + Sholat Aktif, & Drawer Ekosistem NUR */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenLocation}
            aria-label={`Ubah lokasi (${data.location.name})`}
            className="sim-glass inline-flex min-h-10 items-center gap-1.5 rounded-2xl px-2.5 text-xs font-medium text-[#f5efe2] transition-colors hover:border-[#d4b26a]/50 sm:px-3"
          >
            <MapPin className="size-3.5 shrink-0 text-[#dfc07b]" aria-hidden />
            <span className="max-w-[92px] truncate sm:max-w-[140px]">{data.location.name}</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "schedule" ? "simulator" : "schedule")}
            aria-label={`Waktu lokal ${data.localClockLabel}, ${currentPrayerLabel}`}
            className="sim-glass hidden min-h-10 items-center gap-2 rounded-2xl px-3 text-xs text-[#f5efe2] transition-colors hover:border-[#d4b26a]/50 md:inline-flex"
          >
            <span className="font-semibold tabular-nums">{data.localClockLabel}</span>
            <span className="h-3.5 w-px bg-[#dfd4be]/20" aria-hidden />
            <span className="inline-flex items-center gap-1 text-[#e8d29e]">
              <Sparkles className="size-3" aria-hidden />
              <span className="max-w-[115px] truncate">{currentPrayerLabel}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenModules}
            aria-label="Buka menu modul NUR"
            className="sim-glass inline-flex min-h-10 items-center gap-1.5 rounded-2xl px-3 text-xs font-medium text-[#f5efe2] transition-colors hover:border-[#d4b26a]/50"
          >
            <Menu className="size-4 text-[#dfc07b]" aria-hidden />
            <span className="hidden sm:inline">Modul NUR</span>
          </button>
        </div>
      </div>

      {/* Navigasi Ringkas Tablet Portrait / Mobile (< 1024px) */}
      <nav
        aria-label="Navigasi cepat simulator"
        className="sim-glass pointer-events-auto mx-auto mt-2 grid max-w-md grid-cols-5 gap-0.5 rounded-full p-1 lg:hidden"
      >
        {NAV_ITEMS.map((tab) => {
          const active = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleNavClick(tab.id)}
              className={cn(
                "flex min-h-8 items-center justify-center gap-1 rounded-full px-1.5 py-1 text-[10px] font-medium transition-colors sm:text-[11px]",
                active ? "bg-gradient-to-b from-[#ead8ae] to-[#d0ae68] text-[#12171d]" : "text-[#ede5d4]/80",
              )}
            >
              <tab.icon className="hidden size-3 shrink-0 sm:block" aria-hidden />
              <span className="truncate">{tab.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
