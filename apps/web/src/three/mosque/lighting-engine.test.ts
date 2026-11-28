import { describe, expect, it } from "vitest";
import { computeMosqueLighting, formatClockMinutes, resolveActivePrayerFromMinutes } from "./lighting-engine";
import { DEFAULT_ATMOSPHERE_CONTROLS, FALLBACK_PRAYER_MINUTES } from "./presets";

describe("computeMosqueLighting & prayer simulation engine", () => {
  it("menghasilkan fase siang cerah pada Dzuhur dan malam hangat lampu gantung pada Isya", () => {
    const dhuhr = computeMosqueLighting(12 * 60 + 15, FALLBACK_PRAYER_MINUTES, DEFAULT_ATMOSPHERE_CONTROLS);
    const isha = computeMosqueLighting(21 * 60, FALLBACK_PRAYER_MINUTES, DEFAULT_ATMOSPHERE_CONTROLS);

    expect(dhuhr.isNight).toBe(false);
    expect(dhuhr.sunIntensity).toBeGreaterThan(2.5);
    expect(dhuhr.beamOpacity).toBeGreaterThan(0.15);

    expect(isha.isNight).toBe(true);
    expect(isha.sunIntensity).toBeLessThan(0.5);
    expect(isha.chandelierLightIntensity).toBeGreaterThan(dhuhr.chandelierLightIntensity * 4);
  });

  it("merespons seluruh kontrol slider atmosfer secara nyata", () => {
    const base = computeMosqueLighting(15 * 60 + 30, FALLBACK_PRAYER_MINUTES, DEFAULT_ATMOSPHERE_CONTROLS);
    const boosted = computeMosqueLighting(15 * 60 + 30, FALLBACK_PRAYER_MINUTES, {
      ...DEFAULT_ATMOSPHERE_CONTROLS,
      sunIntensity: 1.9,
      fogDensity: 0.9,
      lightingIntensity: 1.5,
      environmentBrightness: 1.6,
    });

    expect(boosted.sunIntensity).toBeGreaterThan(base.sunIntensity * 1.4);
    expect(boosted.environmentIntensity).toBeGreaterThan(base.environmentIntensity * 1.4);
    expect(boosted.fogFar).toBeLessThan(base.fogFar);
  });

  it("menentukan waktu sholat aktif dari menit 0..1439 dengan akurat", () => {
    expect(resolveActivePrayerFromMinutes(5 * 60, FALLBACK_PRAYER_MINUTES)).toBe("fajr");
    expect(resolveActivePrayerFromMinutes(12 * 60 + 30, FALLBACK_PRAYER_MINUTES)).toBe("dhuhr");
    expect(resolveActivePrayerFromMinutes(15 * 60 + 45, FALLBACK_PRAYER_MINUTES)).toBe("asr");
    expect(resolveActivePrayerFromMinutes(18 * 60 + 15, FALLBACK_PRAYER_MINUTES)).toBe("maghrib");
    expect(resolveActivePrayerFromMinutes(20 * 60, FALLBACK_PRAYER_MINUTES)).toBe("isha");
    expect(resolveActivePrayerFromMinutes(2 * 60, FALLBACK_PRAYER_MINUTES)).toBe("isha");
  });

  it("memformat jam 24h termasuk wrap tengah malam", () => {
    expect(formatClockMinutes(0)).toBe("00:00");
    expect(formatClockMinutes(10 * 60 + 15)).toBe("10:15");
    expect(formatClockMinutes(1445)).toBe("00:05");
  });
});
