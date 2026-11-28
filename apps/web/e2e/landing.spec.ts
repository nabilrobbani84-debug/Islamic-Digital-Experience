import { expect, expectNoHorizontalOverflow, test } from "./fixtures";

test.describe("Simulator Masjid 3D (Landing Utama)", () => {
  test("menampilkan simulator masjid penuh layar, navigasi, dan kontrol waktu sholat tanpa overflow", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: /NUR/ })).toBeVisible();
    await expect(page.locator("[data-scene-mode]").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Subuh/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Dzuhur/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Isya/ })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Interaksi panel Jadwal Sholat, Kiblat 3D, dan Atmosfer
    await page.getByRole("button", { name: "Jadwal Sholat" }).first().click();
    await expect(page.getByRole("complementary", { name: /Jadwal sholat lokal/i })).toBeVisible();

    await page.getByRole("button", { name: "Kiblat 3D" }).first().click();
    await expect(page.getByRole("complementary", { name: /Visualisasi Kiblat 3D/i })).toBeVisible();
    await expect(page.getByText(/295\.15°/)).toBeVisible();

    await page.getByRole("button", { name: "Atmosfer" }).first().click();
    await expect(page.getByRole("complementary", { name: /Kontrol atmosfer/i })).toBeVisible();
    await page.getByRole("button", { name: "Golden Hour" }).click();
    await expectNoHorizontalOverflow(page);
  });

  test("tautan Baca Al-Qur'an mewajibkan login dan kembali ke tujuan", async ({ page }) => {
    await page.goto("/?3d=off");
    await page.getByRole("link", { name: /Baca Al-Qur'an/ }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fquran/);
    await page.getByLabel("Email").fill("demo@nur.local");
    await page.getByLabel("Kata sandi", { exact: true }).fill("demo12345");
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await expect(page).toHaveURL(/\/quran$/);
  });

  test("fallback 2D dipakai saat 3D dimatikan (?3d=off) dan three.js tidak diunduh", async ({ page }) => {
    const scripts: string[] = [];
    page.on("request", (req) => {
      if (req.resourceType() === "script") scripts.push(req.url());
    });
    await page.goto("/?3d=off");
    await expect(page.getByTestId("hero-fallback")).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    expect(scripts.filter((u) => /\/assets\/(three|r3f|MosqueSimulatorScene)-/.test(u))).toEqual([]);
  });

  test("scene 3D dimuat lazy saat WebGL tersedia", async ({ page }) => {
    await page.goto("/");
    const mode = await page.locator("[data-scene-mode]").first().getAttribute("data-scene-mode");
    test.skip(mode !== "3d", "Browser CI tanpa WebGL memakai fallback 2D");
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15_000 });
  });

  test("reduced motion tetap menampilkan simulator dengan mulus", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
