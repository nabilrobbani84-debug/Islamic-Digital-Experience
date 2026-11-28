import { useMemo } from "react";
import {
  addDaysIso,
  calculatePrayerTimes,
  calculateQibla,
  findNextPrayer,
  HIJRI_MONTH_NAMES,
  localPartsAt,
  todayInTimeZone,
  toHijri,
  type NextPrayerInfo,
  type PrayerTimesResult,
  type QiblaResult,
} from "@nur/islamic-calculations";
import { usePrayerSettings, type SavedLocation } from "@/stores/prayer-settings";
import { PRESET_LOCATIONS } from "@/features/prayer/locations";
import type { PrayerTimesMinutes } from "@/three/mosque/lighting-engine";

const DEFAULT_FALLBACK_LOCATION: SavedLocation = {
  ...PRESET_LOCATIONS[0]!,
  source: "preset",
};

export interface SimulatorPrayerData {
  location: SavedLocation;
  isDefaultLocation: boolean;
  today: PrayerTimesResult;
  tomorrow: PrayerTimesResult;
  next: NextPrayerInfo | null;
  prayerMinutes: Partial<PrayerTimesMinutes>;
  qibla: QiblaResult;
  localMinutesNow: number;
  localClockLabel: string;
  hijriLabel: string;
}

/**
 * Menghitung seluruh data sholat, kiblat WGS84, dan tanggal Hijriah secara lokal
 * menggunakan `@nur/islamic-calculations`. Memakai lokasi tersimpan pengguna,
 * atau Jakarta sebagai lokasi awal transparan hingga pengguna memilih lokasi sendiri.
 */
export function useSimulatorPrayerData(now: Date): SimulatorPrayerData {
  const { location: savedLocation, methodCode, asrMadhhab, adjustments, hijriAdjustment } = usePrayerSettings();
  const location = savedLocation ?? DEFAULT_FALLBACK_LOCATION;
  const isDefaultLocation = savedLocation === null;

  const dateKey = todayInTimeZone(location.timezone, now);
  const minuteKey = Math.floor(now.getTime() / 60_000);

  const schedule = useMemo(() => {
    const base = {
      latitude: location.latitude,
      longitude: location.longitude,
      elevation: location.elevation ?? undefined,
      timezone: location.timezone,
      method: methodCode,
      asrMadhhab,
      adjustments,
    };
    const today = calculatePrayerTimes({ ...base, date: dateKey });
    const tomorrow = calculatePrayerTimes({ ...base, date: addDaysIso(dateKey, 1) });
    return { today, tomorrow };
  }, [location, dateKey, methodCode, asrMadhhab, adjustments]);

  const qibla = useMemo(
    () => calculateQibla({ latitude: location.latitude, longitude: location.longitude }),
    [location.latitude, location.longitude],
  );

  const hijriLabel = useMemo(() => {
    const [y, m, d] = dateKey.split("-").map(Number);
    const hijri = toHijri({ year: y ?? 2026, month: m ?? 1, day: d ?? 1 }, { adjustmentDays: hijriAdjustment });
    return `${hijri.day} ${HIJRI_MONTH_NAMES[hijri.month - 1] ?? ""} ${hijri.year} H`;
  }, [dateKey, hijriAdjustment]);

  return useMemo(() => {
    const refDate = new Date(minuteKey * 60_000 + 1);
    const local = localPartsAt(location.timezone, refDate);
    const localClockLabel = `${String(Math.floor(local.minutes / 60)).padStart(2, "0")}:${String(local.minutes % 60).padStart(2, "0")}`;
    const next = findNextPrayer(schedule.today, schedule.tomorrow, refDate);

    const t = schedule.today.times;
    const prayerMinutes: Partial<PrayerTimesMinutes> = {
      fajr: t.fajr?.minutes,
      sunrise: t.sunrise?.minutes,
      dhuhr: t.dhuhr?.minutes,
      asr: t.asr?.minutes,
      maghrib: t.maghrib?.minutes,
      isha: t.isha?.minutes,
    };

    return {
      location,
      isDefaultLocation,
      today: schedule.today,
      tomorrow: schedule.tomorrow,
      next,
      prayerMinutes,
      qibla,
      localMinutesNow: local.minutes,
      localClockLabel,
      hijriLabel,
    };
  }, [location, isDefaultLocation, schedule, qibla, hijriLabel, minuteKey]);
}
