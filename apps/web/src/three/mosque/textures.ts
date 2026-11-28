import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
} from "three";

export interface PBRTextureSet {
  map: CanvasTexture;
  normalMap: DataTexture;
  roughnessMap: DataTexture;
  dispose: () => void;
}

export interface MosqueTextureAtlas {
  marbleFloor: PBRTextureSet;
  marbleColumn: PBRTextureSet;
  sandstone: PBRTextureSet;
  courtyardTravertine: PBRTextureSet;
  carvedRelief: PBRTextureSet;
  waterNormal: DataTexture;
  carpet: PBRTextureSet;
  wood: PBRTextureSet;
  zellij: PBRTextureSet;
  brass: PBRTextureSet;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas context unavailable");
  return [canvas, ctx];
}

/** Hash deterministik untuk noise ubin tanpa batas (periodic). */
function hash2(x: number, y: number, period: number, seed: number): number {
  const px = ((x % period) + period) % period;
  const py = ((y % period) + period) % period;
  let n = (px * 374761393 + py * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hash2(x0, y0, period, seed);
  const n10 = hash2(x0 + 1, y0, period, seed);
  const n01 = hash2(x0, y0 + 1, period, seed);
  const n11 = hash2(x0 + 1, y0 + 1, period, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmPeriodic(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let value = 0;
  let amp = 0.5;
  let freq = basePeriod;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += smoothNoise(u, v, freq, seed + i * 31) * amp;
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return value / norm;
}

/** Menghasilkan Normal Map (Sobel) + Roughness Map dari peta ketinggian Float32Array. */
function buildNormalAndRoughness(
  size: number,
  height: Float32Array,
  roughness: Float32Array,
  normalStrength: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): { normalMap: DataTexture; roughnessMap: DataTexture } {
  const normalBytes = new Uint8Array(size * size * 4);
  const roughBytes = new Uint8Array(size * size * 4);

  const sample = (x: number, y: number): number => {
    const px = ((x % size) + size) % size;
    const py = ((y % size) + size) % size;
    return height[py * size + px] ?? 0.5;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      normalBytes[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normalBytes[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normalBytes[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normalBytes[idx + 3] = 255;

      const rv = Math.max(0, Math.min(255, Math.round((roughness[y * size + x] ?? 0.5) * 255)));
      roughBytes[idx] = rv;
      roughBytes[idx + 1] = rv;
      roughBytes[idx + 2] = rv;
      roughBytes[idx + 3] = 255;
    }
  }

  const configure = (tex: DataTexture): DataTexture => {
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = NoColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.magFilter = LinearFilter;
    tex.anisotropy = anisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    normalMap: configure(new DataTexture(normalBytes, size, size, RGBAFormat, UnsignedByteType)),
    roughnessMap: configure(new DataTexture(roughBytes, size, size, RGBAFormat, UnsignedByteType)),
  };
}

function finalizeAlbedo(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** 1. Marmer krem hangat berurat alami dengan sambungan ubin tipis + variasi kilap. */
function createMarbleFloorSet(size: number, repeatX: number, repeatY: number, anisotropy: number, withTiles: boolean): PBRTextureSet {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);

  const tiles = 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ty = (v * tiles) % 1;
    const tileRow = Math.floor(v * tiles);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const tx = (u * tiles) % 1;
      const tileCol = Math.floor(u * tiles);
      const tileShift = withTiles ? (tileRow * 0.37 + tileCol * 0.61) : 0;

      const warp = fbmPeriodic(u + tileShift, v + tileShift * 0.5, 4, 4, 11);
      const fine = fbmPeriodic(u * 2, v * 2, 8, 3, 29);
      const veinWave = Math.sin((u * 2 + v * 1.4 + warp * 2.2) * Math.PI * 2);
      const vein = Math.pow(1 - Math.abs(veinWave), 7.0);
      const secondaryVein = Math.pow(1 - Math.abs(Math.sin((u * 3 - v * 2 + fine * 1.6) * Math.PI * 2)), 11.0);

      // Grout tipis antar lempeng marmer
      const groutDist = withTiles ? Math.min(tx, 1 - tx, ty, 1 - ty) : 1;
      const isGrout = groutDist < 0.008;

      // Warna dasar marmer krem/sandstone hangat
      const toneShift = withTiles ? ((tileRow + tileCol) % 2 === 0 ? 4 : -4) : 0;
      let r = 234 + toneShift - warp * 16 - vein * 42 - secondaryVein * 22;
      let g = 224 + toneShift - warp * 17 - vein * 44 - secondaryVein * 24;
      let b = 205 + toneShift - warp * 18 - vein * 46 - secondaryVein * 26;

      let h = 0.58 - vein * 0.08 + fine * 0.04;
      let rough = 0.16 + warp * 0.11 + vein * 0.14;

      if (isGrout) {
        r *= 0.72;
        g *= 0.71;
        b *= 0.69;
        h = 0.18;
        rough = 0.82;
      }

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[idx + 3] = 255;

      height[y * size + x] = h;
      roughness[y * size + x] = rough;
    }
  }

  ctx.putImageData(img, 0, 0);
  const map = finalizeAlbedo(canvas, repeatX, repeatY, anisotropy);
  const { normalMap, roughnessMap } = buildNormalAndRoughness(size, height, roughness, 1.35, repeatX, repeatY, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** 2. Batu pasir (sandstone ashlar) bertekstur hangat khas arsitektur masjid monumental. */
function createSandstoneSet(size: number, repeatX: number, repeatY: number, anisotropy: number): PBRTextureSet {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);

  const rows = 6;
  const cols = 3;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowIdx = Math.floor(v * rows);
    const rv = (v * rows) % 1;
    const rowOffset = (rowIdx % 2) * 0.5;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cu = (u * cols + rowOffset) % cols;
      const colIdx = Math.floor(cu);
      const ru = cu - colIdx;

      const blockHash = hash2(colIdx, rowIdx, 17, 53);
      const macro = fbmPeriodic(u, v, 6, 4, 71);
      const grain = fbmPeriodic(u, v, 24, 3, 97);
      const pores = hash2(x, y, size, 131);

      const mortar = rv < 0.036 || rv > 0.964 || ru < 0.018 || ru > 0.982;
      const bevel = Math.min(rv, 1 - rv, ru * 2, (1 - ru) * 2);
      const edgeShade = Math.min(1, bevel / 0.09);

      const blockTint = (blockHash - 0.5) * 16;
      let r = 221 + blockTint - macro * 22 - grain * 14 - (pores > 0.93 ? 12 : 0);
      let g = 204 + blockTint * 0.92 - macro * 22 - grain * 13 - (pores > 0.93 ? 11 : 0);
      let b = 175 + blockTint * 0.85 - macro * 24 - grain * 12 - (pores > 0.93 ? 10 : 0);

      let h = 0.55 + (macro - 0.5) * 0.25 + (grain - 0.5) * 0.16 - (1 - edgeShade) * 0.18;
      let rough = 0.72 + grain * 0.18 + (pores > 0.93 ? 0.08 : 0);

      if (mortar) {
        r = 176 - macro * 18;
        g = 161 - macro * 17;
        b = 138 - macro * 15;
        h = 0.16;
        rough = 0.94;
      }

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[idx + 3] = 255;

      height[y * size + x] = h;
      roughness[y * size + x] = rough;
    }
  }

  ctx.putImageData(img, 0, 0);
  const map = finalizeAlbedo(canvas, repeatX, repeatY, anisotropy);
  const { normalMap, roughnessMap } = buildNormalAndRoughness(size, height, roughness, 2.2, repeatX, repeatY, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** 3. Karpet sholat zamrud tua dengan pola lengkung mihrab, garis shaf emas, dan tekstur tenun halus. */
function createPrayerCarpetSet(size: number, repeatX: number, repeatY: number, anisotropy: number): PBRTextureSet {
  const [canvas, ctx] = makeCanvas(size);

  // Dasar hijau zamrud tua yang tenang (bukan neon)
  ctx.fillStyle = "#114734";
  ctx.fillRect(0, 0, size, size);

  // Variasi gradasi lembut di dalam satu petak sajadah (1 petak = 1 shaf x 1 orang)
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, "#0f3f2e");
  grad.addColorStop(0.45, "#15543e");
  grad.addColorStop(0.85, "#114633");
  grad.addColorStop(1, "#0d3829");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const s = size;

  // Garis shaf emas horizontal pada batas atas & bawah petak
  ctx.fillStyle = "#c9ab67";
  ctx.fillRect(0, 0, s, Math.max(4, s * 0.022));
  ctx.fillStyle = "#8a6d33";
  ctx.fillRect(0, s * 0.026, s, Math.max(2, s * 0.009));
  ctx.fillStyle = "#c9ab67";
  ctx.fillRect(0, s * 0.968, s, Math.max(4, s * 0.032));

  // Bingkai vertikal pemisah antar jamaah tipis
  ctx.fillStyle = "rgba(201, 171, 103, 0.34)";
  ctx.fillRect(s * 0.03, s * 0.05, Math.max(2, s * 0.012), s * 0.9);
  ctx.fillRect(s * 0.958, s * 0.05, Math.max(2, s * 0.012), s * 0.9);

  // Lengkung mihrab pada setiap ruang sajadah (mengarah ke -Z / atas tekstur)
  ctx.strokeStyle = "#d1b36c";
  ctx.lineWidth = Math.max(2, s * 0.014);
  ctx.beginPath();
  ctx.moveTo(s * 0.11, s * 0.92);
  ctx.lineTo(s * 0.11, s * 0.36);
  ctx.quadraticCurveTo(s * 0.11, s * 0.16, s * 0.5, s * 0.09);
  ctx.quadraticCurveTo(s * 0.89, s * 0.16, s * 0.89, s * 0.36);
  ctx.lineTo(s * 0.89, s * 0.92);
  ctx.closePath();
  ctx.stroke();

  // Lengkung dalam lebih halus
  ctx.strokeStyle = "rgba(232, 214, 165, 0.55)";
  ctx.lineWidth = Math.max(1.5, s * 0.007);
  ctx.beginPath();
  ctx.moveTo(s * 0.16, s * 0.89);
  ctx.lineTo(s * 0.16, s * 0.38);
  ctx.quadraticCurveTo(s * 0.16, s * 0.21, s * 0.5, s * 0.145);
  ctx.quadraticCurveTo(s * 0.84, s * 0.21, s * 0.84, s * 0.38);
  ctx.lineTo(s * 0.84, s * 0.89);
  ctx.closePath();
  ctx.stroke();

  // Motif ornamen spandrel sudut (geometris lembut)
  ctx.fillStyle = "rgba(182, 146, 74, 0.26)";
  ctx.beginPath();
  ctx.moveTo(s * 0.07, s * 0.06);
  ctx.lineTo(s * 0.36, s * 0.06);
  ctx.quadraticCurveTo(s * 0.14, s * 0.14, s * 0.07, s * 0.32);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(s * 0.93, s * 0.06);
  ctx.lineTo(s * 0.64, s * 0.06);
  ctx.quadraticCurveTo(s * 0.86, s * 0.14, s * 0.93, s * 0.32);
  ctx.closePath();
  ctx.fill();

  // Medali bintang 8 kecil di puncak mihrab karpet
  const cx = s * 0.5;
  const cy = s * 0.28;
  const rOut = s * 0.065;
  const rIn = s * 0.036;
  ctx.fillStyle = "rgba(214, 181, 109, 0.48)";
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rad = i % 2 === 0 ? rOut : rIn;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Medali tengah halus (tempat sujud)
  ctx.strokeStyle = "rgba(209, 179, 108, 0.24)";
  ctx.lineWidth = Math.max(1.5, s * 0.008);
  ctx.beginPath();
  ctx.moveTo(cx, s * 0.44);
  ctx.lineTo(s * 0.68, s * 0.61);
  ctx.lineTo(cx, s * 0.78);
  ctx.lineTo(s * 0.32, s * 0.61);
  ctx.closePath();
  ctx.stroke();

  // Tambahkan serat tenun wol (weave micro-texture) pada seluruh piksel + bangun height & roughness
  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const weave = ((x % 2) ^ (y % 2)) ? 1 : -1;
      const tuft = (hash2(x, y, size, 211) - 0.5) * 14;
      const band = Math.sin((y / size) * Math.PI * 96) * 3;
      const delta = weave * 4 + tuft + band;

      const r = Math.max(0, Math.min(255, Math.round((data[idx] ?? 0) + delta)));
      const g = Math.max(0, Math.min(255, Math.round((data[idx + 1] ?? 0) + delta)));
      const b = Math.max(0, Math.min(255, Math.round((data[idx + 2] ?? 0) + delta * 0.85)));
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;

      // Motif emas sedikit lebih tinggi dari dasar serat wol
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      height[y * size + x] = 0.42 + lum * 0.28 + weave * 0.08 + (tuft / 14) * 0.14;
      // Kain karpet sangat matte (roughness 0.84..0.96), sama sekali tidak plastik
      roughness[y * size + x] = 0.86 + (1 - lum) * 0.09 + (weave > 0 ? 0.02 : -0.02);
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = finalizeAlbedo(canvas, repeatX, repeatY, anisotropy);
  const { normalMap, roughnessMap } = buildNormalAndRoughness(size, height, roughness, 2.4, repeatX, repeatY, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** 4. Kayu kenari / cedar gelap hangat untuk mimbar, panel mihrab, dan gerbang pintu utama. */
function createWoodSet(size: number, repeatX: number, repeatY: number, anisotropy: number): PBRTextureSet {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp = fbmPeriodic(u, v, 4, 4, 307);
      const grain = Math.sin((u * 14 + warp * 3.8) * Math.PI * 2) * 0.5 + 0.5;
      const fine = fbmPeriodic(u * 4, v, 16, 3, 331);
      const pore = fine < 0.25 ? 0.18 : 0;

      const r = 104 + grain * 34 - fine * 18 - pore * 30;
      const g = 66 + grain * 24 - fine * 14 - pore * 22;
      const b = 38 + grain * 15 - fine * 10 - pore * 14;

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[idx + 3] = 255;

      height[y * size + x] = 0.45 + grain * 0.25 - pore * 0.3;
      roughness[y * size + x] = 0.42 + (1 - grain) * 0.14 + pore * 0.28;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = finalizeAlbedo(canvas, repeatX, repeatY, anisotropy);
  const { normalMap, roughnessMap } = buildNormalAndRoughness(size, height, roughness, 1.8, repeatX, repeatY, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** 5. Keramik geometris Islam (Zellij / dado dinding bawah) dengan pola bintang 8 titik. */
function createZellijTileSet(size: number, repeatX: number, repeatY: number, anisotropy: number): PBRTextureSet {
  const [canvas, ctx] = makeCanvas(size);
  const s = size;

  // Latar krem hangat
  ctx.fillStyle = "#dfd3bc";
  ctx.fillRect(0, 0, s, s);

  // Kisi garis geometris
  const drawOctagram = (cx: number, cy: number, radius: number, fill: string, stroke: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, s * 0.01);

    for (let rot = 0; rot < 2; rot++) {
      ctx.save();
      ctx.rotate((rot * Math.PI) / 4);
      ctx.beginPath();
      ctx.rect(-radius, -radius, radius * 2, radius * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };

  // Bintang zamrud di tengah & sudut (berulang mulus secara periodik!)
  drawOctagram(s * 0.5, s * 0.5, s * 0.19, "#0f5240", "#c9a861");
  for (const [cx, cy] of [
    [0, 0],
    [s, 0],
    [0, s],
    [s, s],
  ]) {
    drawOctagram(cx, cy, s * 0.17, "#163b47", "#c9a861");
  }

  // Penghubung geometris warna oker/perunggu di sisi tengah
  ctx.fillStyle = "#b59150";
  ctx.strokeStyle = "#f2e9d8";
  ctx.lineWidth = Math.max(1.5, s * 0.008);
  for (const [cx, cy] of [
    [s * 0.5, 0],
    [s * 0.5, s],
    [0, s * 0.5],
    [s, s * 0.5],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.11);
    ctx.lineTo(cx + s * 0.11, cy);
    ctx.lineTo(cx, cy + s * 0.11);
    ctx.lineTo(cx - s * 0.11, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Inti krem emas di tengah bintang
  ctx.fillStyle = "#e8d6a5";
  ctx.beginPath();
  ctx.arc(s * 0.5, s * 0.5, s * 0.06, 0, Math.PI * 2);
  ctx.fill();

  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const r = data[idx] ?? 0;
      const g = data[idx + 1] ?? 0;
      const b = data[idx + 2] ?? 0;
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      const subtle = (hash2(x, y, size, 409) - 0.5) * 8;
      data[idx] = Math.max(0, Math.min(255, Math.round(r + subtle)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g + subtle)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b + subtle)));

      // Keramik berglasir agak halus, nat sedikit lebih kasar
      height[y * size + x] = 0.5 + (lum - 0.5) * 0.25;
      roughness[y * size + x] = lum > 0.78 ? 0.58 : 0.24;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = finalizeAlbedo(canvas, repeatX, repeatY, anisotropy);
  const { normalMap, roughnessMap } = buildNormalAndRoughness(size, height, roughness, 1.9, repeatX, repeatY, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** 6. Kuningan antik / perunggu brushed halus (bukan emas cermin buatan). */
function createBrassSet(size: number, anisotropy: number): PBRTextureSet {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const brush = fbmPeriodic(u * 0.5, v * 12, 8, 3, 503);
      const patina = fbmPeriodic(u, v, 6, 3, 541);
      const r = 196 + brush * 22 - patina * 24;
      const g = 160 + brush * 18 - patina * 22;
      const b = 94 + brush * 12 - patina * 18;

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[idx + 3] = 255;

      height[y * size + x] = 0.5 + brush * 0.14;
      roughness[y * size + x] = 0.28 + patina * 0.22 + (1 - brush) * 0.08;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = finalizeAlbedo(canvas, 2, 2, anisotropy);
  const { normalMap, roughnessMap } = buildNormalAndRoughness(size, height, roughness, 0.9, 2, 2, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** 7. Ubin Travertine Pelataran Luas (lempeng batu kapur krem bervariasi lembut dengan nat alami). */
function createCourtyardTravertineSet(size: number, repeatX: number, repeatY: number, anisotropy: number): PBRTextureSet {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);

  const rows = 4;
  const cols = 4;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowIdx = Math.floor(v * rows);
    const rv = (v * rows) % 1;
    const shift = (rowIdx % 2) * 0.5;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cu = (u * cols + shift) % cols;
      const colIdx = Math.floor(cu);
      const ru = cu - colIdx;

      const slabHash = hash2(colIdx, rowIdx, 19, 613);
      const macro = fbmPeriodic(u, v, 5, 4, 641);
      const vein = Math.sin((u * 3 + v * 1.5 + macro * 2.0) * Math.PI * 2);
      const subtleVein = Math.pow(1 - Math.abs(vein), 6.0);

      const isJoint = rv < 0.02 || rv > 0.98 || ru < 0.02 || ru > 0.98;
      const slabShift = (slabHash - 0.5) * 18;

      let r = 216 + slabShift - macro * 18 - subtleVein * 18;
      let g = 204 + slabShift * 0.94 - macro * 18 - subtleVein * 18;
      let b = 184 + slabShift * 0.88 - macro * 19 - subtleVein * 18;

      let h = 0.56 + (macro - 0.5) * 0.14;
      // Permukaan travertine satin (terpantul hangat di cahaya golden hour, tidak licin seperti plastik)
      let rough = 0.42 + macro * 0.2 + slabHash * 0.08;

      if (isJoint) {
        r *= 0.7;
        g *= 0.69;
        b *= 0.67;
        h = 0.18;
        rough = 0.88;
      }

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[idx + 3] = 255;

      height[y * size + x] = h;
      roughness[y * size + x] = rough;
    }
  }

  ctx.putImageData(img, 0, 0);
  const map = finalizeAlbedo(canvas, repeatX, repeatY, anisotropy);
  const { normalMap, roughnessMap } = buildNormalAndRoughness(size, height, roughness, 1.45, repeatX, repeatY, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** 8. Relief Ukiran Batu Pasir Geometris Islam (untuk bingkai pishtaq, spandrel gerbang, & menara). */
function createCarvedReliefSet(size: number, repeatX: number, repeatY: number, anisotropy: number): PBRTextureSet {
  const [canvas, ctx] = makeCanvas(size);
  const s = size;

  ctx.fillStyle = "#cbb796";
  ctx.fillRect(0, 0, s, s);

  // Jalinan bintang 8 & kisi geometris berelief timbul (stone carving)
  const drawStarGrid = (cx: number, cy: number, r: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "#e6d8be";
    ctx.lineWidth = Math.max(2, s * 0.018);
    ctx.fillStyle = "#b59d79";
    for (let rot = 0; rot < 2; rot++) {
      ctx.save();
      ctx.rotate((rot * Math.PI) / 4);
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  drawStarGrid(s * 0.5, s * 0.5, s * 0.24);
  for (const [cx, cy] of [
    [0, 0],
    [s, 0],
    [0, s],
    [s, s],
  ]) {
    drawStarGrid(cx, cy, s * 0.22);
  }
  ctx.strokeStyle = "#dfcfb0";
  ctx.lineWidth = Math.max(1.5, s * 0.012);
  ctx.strokeRect(s * 0.04, s * 0.04, s * 0.92, s * 0.92);

  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const grain = (hash2(x, y, size, 701) - 0.5) * 10;
      const r = Math.max(0, Math.min(255, Math.round((data[idx] ?? 200) + grain)));
      const g = Math.max(0, Math.min(255, Math.round((data[idx + 1] ?? 182) + grain)));
      const b = Math.max(0, Math.min(255, Math.round((data[idx + 2] ?? 150) + grain)));
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;

      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      height[y * size + x] = lum;
      roughness[y * size + x] = 0.82 + (1 - lum) * 0.12;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = finalizeAlbedo(canvas, repeatX, repeatY, anisotropy);
  const { normalMap, roughnessMap } = buildNormalAndRoughness(size, height, roughness, 2.8, repeatX, repeatY, anisotropy);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** 9. Peta Normal Riak Air Halus Seamless untuk Kolam Refleksi Pelataran. */
function createWaterNormalTexture(size: number, anisotropy: number): DataTexture {
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const w1 = Math.sin((u * 4 + v * 2) * Math.PI * 2) * 0.25;
      const w2 = Math.cos((u * 3 - v * 5) * Math.PI * 2) * 0.2;
      const n = fbmPeriodic(u, v, 8, 3, 823);
      height[y * size + x] = 0.5 + w1 * 0.22 + w2 * 0.18 + (n - 0.5) * 0.45;
      rough[y * size + x] = 0.08;
    }
  }
  const { normalMap, roughnessMap } = buildNormalAndRoughness(size, height, rough, 0.9, 4, 8, anisotropy);
  roughnessMap.dispose();
  return normalMap;
}

/** Membangun seluruh atlas tekstur PBR prosedural sesuai tier kualitas perangkat. */
export function buildMosqueTextureAtlas(tier: "high" | "medium" | "low"): MosqueTextureAtlas {
  const size = tier === "high" ? 512 : tier === "medium" ? 384 : 256;
  const smallSize = tier === "high" ? 256 : 128;
  const anisotropy = tier === "high" ? 8 : tier === "medium" ? 4 : 2;

  const marbleFloor = createMarbleFloorSet(size, 10, 12, anisotropy, true);
  const marbleColumn = createMarbleFloorSet(smallSize, 2, 4, anisotropy, false);
  const sandstone = createSandstoneSet(size, 6, 3, anisotropy);
  const courtyardTravertine = createCourtyardTravertineSet(size, 16, 18, anisotropy);
  const carvedRelief = createCarvedReliefSet(smallSize, 3, 3, anisotropy);
  const waterNormal = createWaterNormalTexture(smallSize, anisotropy);
  // Karpet lebar 21,6 m x panjang 29 m -> 16 saf x 18 petak jamaah
  const carpet = createPrayerCarpetSet(size, 18, 20, anisotropy);
  const wood = createWoodSet(smallSize, 2, 2, anisotropy);
  const zellij = createZellijTileSet(smallSize, 16, 2, anisotropy);
  const brass = createBrassSet(smallSize, anisotropy);

  return {
    marbleFloor,
    marbleColumn,
    sandstone,
    courtyardTravertine,
    carvedRelief,
    waterNormal,
    carpet,
    wood,
    zellij,
    brass,
    dispose: () => {
      marbleFloor.dispose();
      marbleColumn.dispose();
      sandstone.dispose();
      courtyardTravertine.dispose();
      carvedRelief.dispose();
      waterNormal.dispose();
      carpet.dispose();
      wood.dispose();
      zellij.dispose();
      brass.dispose();
    },
  };
}
