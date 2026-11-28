import { Link } from "react-router";
import { ArrowUpRight, Calendar, Clock, MapPin, Minus, Plus, ShieldAlert, X } from "lucide-react";
import { OBLIGATORY_PRAYERS, PRAYER_KEYS, PRAYER_METHODS } from "@nur/islamic-calculations";
import { usePrayerSettings } from "@/stores/prayer-settings";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import { PRAYER_LABELS, remainingMs } from "@/features/prayer/usePrayerTimes";
import { formatCountdown } from "@/lib/format";
import type { ObligatoryPrayerKey } from "@/three/mosque/types";
import type { SimulatorPrayerData } from "../useSimulatorPrayerData";
import { cn } from "@/lib/cn";

interface PrayerSchedulePanelProps {
  data: SimulatorPrayerData;
  now: Date;
  onOpenLocation: () => void;
  onClose: () => void;
}

/** Panel floating Jadwal Sholat real-time berbasis mesin astronomi lokal `@nur/islamic-calculations`. */
export function PrayerSchedulePanel({ data, now, onOpenLocation, onClose }: PrayerSchedulePanelProps) {
  const { methodCode, setMethod, asrMadhhab, setAsrMadhhab, adjustments, setAdjustment } = usePrayerSettings();
  const selectPrayerTime = useMosqueSimulator((s) => s.selectPrayerTime);
  const method = PRAYER_METHODS[methodCode];

  return (
    <aside
      aria-label="Jadwal sholat lokal"
      className="sim-glass pointer-events-auto flex max-h-[calc(100dvh-13rem)] w-full flex-col overflow-hidden rounded-3xl text-[#f7f2e8] shadow-2xl sm:w-[370px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.22em] text-[#dfc07b] uppercase">Jadwal Sholat Lokal</p>
          <h2 className="mt-0.5 text-lg font-bold text-[#faf6ed]">{data.location.name}</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#dfd4be]/75">
            <Calendar className="size-3.5 text-[#dfc07b]" aria-hidden />
            <span>{data.hijriLabel}</span>
            <span>·</span>
            <span>{data.location.timezone}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel jadwal sholat"
          className="inline-flex size-8 items-center justify-center rounded-full text-[#dfd4be]/75 hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="scrollbar-none flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {/* Hitung Mundur Sholat Berikutnya */}
        {data.next && (
          <div className="rounded-2xl border border-[#d4b26a]/25 bg-gradient-to-br from-[#0b4935]/55 to-[#101820]/65 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium tracking-wider text-[#e2cda0] uppercase">
                Menuju {PRAYER_LABELS[data.next.key]}
              </span>
              <span className="rounded-full bg-[#d4b26a]/18 px-2 py-0.5 text-[10px] font-semibold text-[#ebd29a]">
                {data.today.methodCode}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-3xl font-bold text-[#faf4e8] tabular-nums" role="timer" aria-live="off">
              {formatCountdown(remainingMs(data.next, now))}
            </p>
            <p className="mt-1 text-xs text-[#dfd4be]/75">
              {data.next.current
                ? `Sedang berlangsung waktu ${PRAYER_LABELS[data.next.current]}`
                : "Di luar rentang waktu sholat wajib"}
            </p>
          </div>
        )}

        {/* Daftar Waktu Sholat (klik untuk mensimulasikan pencahayaan 3D) */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#e8d6ad]">
              <Clock className="size-3.5" aria-hidden /> Hari ini ({data.today.date})
            </span>
            <span className="text-[11px] text-[#dfd4be]/65">Klik untuk pratinjau cahaya</span>
          </div>
          <ul className="space-y-1.5">
            {PRAYER_KEYS.map((key) => {
              const t = data.today.times[key];
              const isNext = data.next?.key === key;
              const isSunrise = key === "sunrise";
              return (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!t) return;
                      if (isSunrise) {
                        useMosqueSimulator.getState().setTimeMinutes(t.minutes + 10);
                      } else {
                        selectPrayerTime(key as ObligatoryPrayerKey, t.minutes + 10);
                      }
                    }}
                    className={cn(
                      "flex min-h-10 w-full items-center justify-between rounded-xl px-3.5 py-2 text-sm transition-colors",
                      isNext
                        ? "border border-[#2fb488]/45 bg-[#087f5b]/40 font-semibold text-[#f7f4ec]"
                        : "border border-white/8 bg-white/5 text-[#ece4d4] hover:border-[#d4b26a]/40 hover:bg-white/10",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span>{PRAYER_LABELS[key]}</span>
                      {isNext && <span className="rounded-full bg-[#2fb488]/25 px-1.5 py-0.5 text-[10px] text-[#b4f2dc]">Berikutnya</span>}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">{t?.label ?? "--:--"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Lokasi & Transparansi Metode */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/4 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#f0e6d2]">Lokasi Perhitungan</p>
              <p className="truncate text-[11px] text-[#dfd4be]/70">
                {data.location.latitude.toFixed(4)}°, {data.location.longitude.toFixed(4)}°
                {data.isDefaultLocation ? " (bawaan)" : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLocation}
              className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-xl border border-[#d4b26a]/45 bg-[#d4b26a]/15 px-3 text-xs font-medium text-[#f2dfb1] hover:bg-[#d4b26a]/25"
            >
              <MapPin className="size-3.5" aria-hidden /> Ubah
            </button>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#e6dac3]">Metode Perhitungan</span>
            <select
              value={methodCode}
              onChange={(e) => setMethod(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#111820]/90 px-3 py-2 text-xs text-[#f6f1e6] focus:border-[#d4b26a] focus:outline-none"
            >
              {Object.values(PRAYER_METHODS).map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>

          {method && (
            <div className="rounded-xl bg-black/25 p-2.5 text-[11px] text-[#dfd4be]/80">
              <p>
                Sudut Subuh <strong className="text-[#f5ebd6]">{method.fajrAngle}°</strong> · Isya{" "}
                <strong className="text-[#f5ebd6]">
                  {method.ishaIntervalMinutes ? `${method.ishaIntervalMinutes} mnt` : `${method.ishaAngle}°`}
                </strong>
                {method.ihtiyatMinutes ? ` · Ihtiyath +${method.ihtiyatMinutes} mnt` : ""}
              </p>
              {!method.verified && (
                <p className="mt-1.5 flex items-start gap-1.5 text-amber-300/90">
                  <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span>{method.note ?? "Parameter metode dapat disesuaikan dengan otoritas lokal."}</span>
                </p>
              )}
            </div>
          )}

          {/* Madzhab Ashar */}
          <div>
            <span className="text-xs font-medium text-[#e6dac3]">Madzhab Ashar</span>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {(
                [
                  { value: "STANDARD", label: "Jumhur (Syafi'i)" },
                  { value: "HANAFI", label: "Hanafi (2× bayangan)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={asrMadhhab === opt.value}
                  onClick={() => setAsrMadhhab(opt.value)}
                  className={cn(
                    "min-h-8 rounded-xl border px-2.5 text-xs font-medium transition-colors",
                    asrMadhhab === opt.value
                      ? "border-[#d4b26a]/70 bg-[#d4b26a]/22 text-[#f7e7c0]"
                      : "border-white/10 bg-white/4 text-[#dfd4be]/75 hover:text-white",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Koreksi Menit */}
          <div>
            <span className="text-xs font-medium text-[#e6dac3]">Koreksi Manual (menit)</span>
            <ul className="mt-1.5 space-y-1">
              {OBLIGATORY_PRAYERS.map((k) => {
                const v = adjustments[k] ?? 0;
                return (
                  <li key={k} className="flex items-center justify-between text-xs">
                    <span className="text-[#dfd4be]/80">{PRAYER_LABELS[k]}</span>
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Kurangi ${PRAYER_LABELS[k]} 1 menit`}
                        disabled={v <= -30}
                        onClick={() => setAdjustment(k, v - 1)}
                        className="inline-flex size-7 items-center justify-center rounded-lg border border-white/12 bg-white/5 hover:bg-white/12 disabled:opacity-40"
                      >
                        <Minus className="size-3" />
                      </button>
                      <output className="w-9 text-center font-mono tabular-nums">{v > 0 ? `+${v}` : v}</output>
                      <button
                        type="button"
                        aria-label={`Tambah ${PRAYER_LABELS[k]} 1 menit`}
                        disabled={v >= 30}
                        onClick={() => setAdjustment(k, v + 1)}
                        className="inline-flex size-7 items-center justify-center rounded-lg border border-white/12 bg-white/5 hover:bg-white/12 disabled:opacity-40"
                      >
                        <Plus className="size-3" />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 px-5 py-3">
        <Link
          to="/prayer"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d4b26a]/35 bg-[#d4b26a]/12 py-2 text-xs font-semibold text-[#f3dfb0] transition-colors hover:bg-[#d4b26a]/22"
        >
          Buka Jadwal Bulanan & Pengingat Adzan <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </aside>
  );
}
