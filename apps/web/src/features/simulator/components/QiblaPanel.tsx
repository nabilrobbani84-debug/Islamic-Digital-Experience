import { Link } from "react-router";
import { ArrowUpRight, Compass, Eye, EyeOff, MapPin, Navigation, Target, X } from "lucide-react";
import { KAABA, qiblaRelativeAngle } from "@nur/islamic-calculations";
import { useDeviceHeading } from "@/hooks/useDeviceHeading";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { formatNumber } from "@/lib/format";
import type { SimulatorPrayerData } from "../useSimulatorPrayerData";
import { cn } from "@/lib/cn";

interface QiblaPanelProps {
  data: SimulatorPrayerData;
  onOpenLocation: () => void;
  onClose: () => void;
}

/** Panel Kiblat 3D: kompas azimut WGS84 menuju Ka'bah, kontrol overlay 3D di lantai masjid, & sensor kompas perangkat. */
export function QiblaPanel({ data, onOpenLocation, onClose }: QiblaPanelProps) {
  const showQiblaOverlay = useMosqueSimulator((s) => s.showQiblaOverlay);
  const setShowQiblaOverlay = useMosqueSimulator((s) => s.setShowQiblaOverlay);
  const setCameraPreset = useMosqueSimulator((s) => s.setCameraPreset);

  const sensor = useDeviceHeading();
  const sensorActive = sensor.status === "active" && sensor.absolute;
  const heading = sensorActive ? sensor.heading : null;
  const relative = heading !== null ? qiblaRelativeAngle(data.qibla.bearing, heading) : null;
  const offBy = relative === null ? null : relative > 180 ? relative - 360 : relative;
  const aligned = offBy !== null && Math.abs(offBy) <= 5;
  const dialRot = heading === null ? 0 : -heading;

  return (
    <aside
      aria-label="Visualisasi Kiblat 3D"
      className="sim-glass pointer-events-auto flex max-h-[calc(100dvh-13rem)] w-full flex-col overflow-hidden rounded-3xl text-[#f7f2e8] shadow-2xl sm:w-[370px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.22em] text-[#dfc07b] uppercase">Kiblat 3D · WGS84</p>
          <h2 className="mt-0.5 text-lg font-bold text-[#faf6ed]">Orientasi Ka'bah</h2>
          <p className="mt-0.5 text-xs text-[#dfd4be]/75">
            {data.location.name} → Masjidil Haram, Makkah
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel kiblat"
          className="inline-flex size-8 items-center justify-center rounded-full text-[#dfd4be]/75 hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="scrollbar-none flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {/* Kompas HUD Presisi */}
        <div className="flex flex-col items-center rounded-2xl border border-[#d4b26a]/25 bg-black/25 p-4">
          <svg viewBox="-120 -120 240 240" className="size-44" role="img" aria-label={`Kompas kiblat ${data.qibla.bearing.toFixed(1)} derajat ${data.qibla.direction}`}>
            <circle r="108" fill="#0d1720" stroke="#d4b26a" strokeOpacity="0.45" strokeWidth="1.5" />
            <circle r="86" fill="none" stroke="#d4b26a" strokeOpacity="0.2" strokeDasharray="3 5" />
            <g transform={`rotate(${dialRot})`}>
              {Array.from({ length: 36 }, (_, i) => {
                const a = i * 10;
                const major = a % 90 === 0;
                return (
                  <line
                    key={a}
                    x1="0"
                    y1={major ? -104 : -101}
                    x2="0"
                    y2={major ? -92 : -96}
                    stroke="#e8d6a5"
                    strokeOpacity={major ? 0.9 : 0.35}
                    strokeWidth={major ? 2 : 1}
                    transform={`rotate(${a})`}
                  />
                );
              })}
              <text x="0" y="-76" textAnchor="middle" fill="#e0665e" fontSize="12" fontWeight="700">
                U
              </text>
              <text x="78" y="4" textAnchor="middle" fill="#cfc5b2" fontSize="10">
                T
              </text>
              <text x="0" y="84" textAnchor="middle" fill="#cfc5b2" fontSize="10">
                S
              </text>
              <text x="-78" y="4" textAnchor="middle" fill="#cfc5b2" fontSize="10">
                B
              </text>

              {/* Jarum Azimut Kiblat */}
              <g transform={`rotate(${data.qibla.bearing})`}>
                <line x1="0" y1="12" x2="0" y2="-70" stroke="#e4c274" strokeWidth="3.5" strokeLinecap="round" />
                <polygon points="0,-88 -7,-66 7,-66" fill="#e4c274" />
                <rect x="-7" y="-98" width="14" height="14" rx="2" fill="#141416" stroke="#e4c274" strokeWidth="1.5" />
              </g>
            </g>
            <circle r="5.5" fill="#e4c274" />
          </svg>

          <p className="mt-2 text-center text-xs text-[#dfd4be]/80" aria-live="polite">
            {sensorActive
              ? aligned
                ? "Perangkat Anda menghadap arah kiblat."
                : `Putar ${offBy !== null && offBy > 0 ? "ke kanan" : "ke kiri"} ${offBy !== null ? Math.abs(Math.round(offBy)) : 0}°`
              : "Azimut diukur searah jarum jam dari Utara Sejati (U)."}
          </p>
        </div>

        {/* Angka Azimut & Jarak Akurat */}
        <dl className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <dt className="text-[11px] text-[#dfd4be]/70">Azimut Kiblat</dt>
            <dd className="mt-0.5 font-mono text-2xl font-bold text-[#ecd299] tabular-nums">{data.qibla.bearing.toFixed(2)}°</dd>
            <dd className="text-[11px] text-[#dfd4be]/70">{data.qibla.direction}</dd>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <dt className="text-[11px] text-[#dfd4be]/70">Jarak ke Ka'bah</dt>
            <dd className="mt-0.5 font-mono text-xl font-bold text-[#faf6ed] tabular-nums">{formatNumber(Math.round(data.qibla.distanceKm))} km</dd>
            <dd className="text-[11px] text-[#dfd4be]/70">
              {KAABA.latitude}°N, {KAABA.longitude}°E
            </dd>
          </div>
        </dl>

        {/* Kontrol Proyeksi Kiblat 3D di Dalam Masjid */}
        <div className="space-y-2 rounded-2xl border border-white/10 bg-white/4 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#f0e6d2]">
            <Compass className="size-3.5 text-[#dfc07b]" aria-hidden /> Visualisasi di Aula Masjid 3D
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={showQiblaOverlay}
              onClick={() => setShowQiblaOverlay(!showQiblaOverlay)}
              className={cn(
                "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
                showQiblaOverlay
                  ? "border-[#2fb488]/60 bg-[#087f5b]/35 text-[#c7f5e4]"
                  : "border-white/15 bg-white/5 text-[#e6dcc8]",
              )}
            >
              {showQiblaOverlay ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
              <span>{showQiblaOverlay ? "Kompas 3D Aktif" : "Tampilkan 3D"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowQiblaOverlay(true);
                setCameraPreset("elevated-view");
              }}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#d4b26a]/45 bg-[#d4b26a]/15 px-3 text-xs font-medium text-[#f5e3b8] hover:bg-[#d4b26a]/25"
            >
              <Target className="size-3.5" aria-hidden /> Fokus Sumbu
            </button>
          </div>

          {sensor.status === "needs-permission" && (
            <button
              type="button"
              onClick={() => void sensor.requestPermission()}
              className="mt-1 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-nur px-3 text-xs font-semibold text-ivory"
            >
              <Navigation className="size-3.5" aria-hidden /> Aktifkan Sensor Kompas Perangkat
            </button>
          )}

          <div className="flex items-center justify-between pt-1 text-xs">
            <span className="truncate text-[#dfd4be]/75">
              {data.location.name} ({data.location.latitude.toFixed(3)}, {data.location.longitude.toFixed(3)})
            </span>
            <button
              type="button"
              onClick={onOpenLocation}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-[#e5c782] hover:underline"
            >
              <MapPin className="size-3" aria-hidden /> Ganti
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 px-5 py-3">
        <Link
          to="/qibla"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d4b26a]/35 bg-[#d4b26a]/12 py-2 text-xs font-semibold text-[#f3dfb0] transition-colors hover:bg-[#d4b26a]/22"
        >
          Buka Halaman Kompas Kiblat Penuh <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </aside>
  );
}
