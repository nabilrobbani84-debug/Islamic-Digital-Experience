import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/tests/render";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import MosqueSimulatorPage from "./MosqueSimulatorPage";

describe("MosqueSimulatorPage", () => {
  beforeEach(() => {
    useMosqueSimulator.setState({
      activePanel: "simulator",
      zone: "exterior",
      portalTransition: "idle",
      nearEntrance: false,
      doorsOpen: true,
      timeMinutes: 16 * 60 + 15,
      cameraPreset: "ext-overview",
      cameraMode: "orbit",
      selectedHotspot: null,
      showQiblaOverlay: false,
      atmospherePreset: "golden-hour",
    });
  });

  it("menampilkan navigasi eksterior/interior terpadu, fallback 2D di jsdom, dan 5 penanda waktu sholat", () => {
    renderWithProviders(<MosqueSimulatorPage />);
    expect(screen.getByRole("heading", { level: 1, name: /NUR/ })).toBeInTheDocument();
    expect(screen.getByTestId("hero-fallback")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Eksterior" })[0]).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Interior" })[0]).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Masuk Masjid/ })).toBeInTheDocument();

    const group = screen.getByRole("group", { name: "Pilih waktu sholat" });
    expect(within(group).getByRole("button", { name: /Subuh/ })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: /Dzuhur/ })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: /Ashar/ })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: /Maghrib/ })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: /Isya/ })).toBeInTheDocument();
  });

  it("mendukung transisi mulus Masuk Masjid (Eksterior -> Interior) dan Keluar ke Pelataran", () => {
    renderWithProviders(<MosqueSimulatorPage />);

    // Klik Masuk Masjid -> berpindah ke interior (dalam mode 2D jsdom transisi portal selesai instan)
    fireEvent.click(screen.getByRole("button", { name: /Masuk Masjid/ }));
    expect(useMosqueSimulator.getState().zone).toBe("interior");
    expect(useMosqueSimulator.getState().doorsOpen).toBe(true);

    // Klik Keluar ke Pelataran -> kembali ke eksterior
    fireEvent.click(screen.getByRole("button", { name: /Keluar ke Pelataran/ }));
    expect(useMosqueSimulator.getState().zone).toBe("exterior");
  });

  it("mengubah waktu simulasi saat tombol waktu sholat diklik dan membuka panel Jadwal, Kiblat 3D, serta Atmosfer", async () => {
    renderWithProviders(<MosqueSimulatorPage />);
    const group = screen.getByRole("group", { name: "Pilih waktu sholat" });

    fireEvent.click(within(group).getByRole("button", { name: /Isya/ }));
    expect(useMosqueSimulator.getState().activePrayer).toBe("isha");
    expect(useMosqueSimulator.getState().timeMinutes).toBeGreaterThanOrEqual(18 * 60);

    fireEvent.click(screen.getByRole("button", { name: "Jadwal Sholat" }));
    expect(await screen.findByRole("complementary", { name: /Jadwal sholat lokal/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Kiblat 3D" }));
    expect(await screen.findByRole("complementary", { name: /Visualisasi Kiblat 3D/i })).toBeInTheDocument();
    expect(screen.getByText(/295\.15°/)).toBeInTheDocument();
    expect(useMosqueSimulator.getState().showQiblaOverlay).toBe(true);

    fireEvent.click(screen.getAllByRole("button", { name: "Atmosfer" })[0]!);
    expect(await screen.findByRole("complementary", { name: /Kontrol atmosfer/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pagi Cerah" }));
    expect(useMosqueSimulator.getState().atmospherePreset).toBe("morning");
  });

  it("membuka preset kamera eksterior & interior dan mengganti sudut kamera", () => {
    renderWithProviders(<MosqueSimulatorPage />);
    fireEvent.click(screen.getAllByRole("button", { name: /Buka preset kamera/ })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Kolam" }));
    expect(useMosqueSimulator.getState().cameraPreset).toBe("ext-pool");

    // Beralih ke tab kamera Interior di dalam panel kamera
    fireEvent.click(screen.getAllByRole("button", { name: "Interior" }).at(-1)!);
    fireEvent.click(screen.getByRole("button", { name: "Mihrab" }));
    expect(useMosqueSimulator.getState().cameraPreset).toBe("mihrab-view");
    expect(useMosqueSimulator.getState().zone).toBe("interior");
  });
});
