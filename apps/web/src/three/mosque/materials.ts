import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, Vector2 } from "three";
import { buildMosqueTextureAtlas, type MosqueTextureAtlas } from "./textures";

export interface MosqueMaterialLibrary {
  atlas: MosqueTextureAtlas;
  marbleFloor: MeshPhysicalMaterial;
  marbleAccent: MeshStandardMaterial;
  marbleColumn: MeshPhysicalMaterial;
  sandstoneWall: MeshStandardMaterial;
  sandstoneExtrude: MeshStandardMaterial;
  sandstoneCarved: MeshStandardMaterial;
  sandstoneRelief: MeshStandardMaterial;
  sandstoneReliefTall: MeshStandardMaterial;
  sandstoneDark: MeshStandardMaterial;
  courtyardPaving: MeshStandardMaterial;
  courtyardTrim: MeshStandardMaterial;
  carpet: MeshStandardMaterial;
  carpetBorder: MeshStandardMaterial;
  wood: MeshStandardMaterial;
  woodDark: MeshStandardMaterial;
  zellijDado: MeshStandardMaterial;
  zellijMihrab: MeshStandardMaterial;
  brass: MeshStandardMaterial;
  goldInlay: MeshStandardMaterial;
  domePlaster: MeshStandardMaterial;
  windowLattice: MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Perpustakaan material PBR arsitektural masjid yang dibagikan lintas komponen
 * (zero redundant material allocation, kalibrasi non-plastik).
 */
export function createMosqueMaterials(tier: "high" | "medium" | "low"): MosqueMaterialLibrary {
  const atlas = buildMosqueTextureAtlas(tier);

  const marbleFloor = new MeshPhysicalMaterial({
    map: atlas.marbleFloor.map,
    normalMap: atlas.marbleFloor.normalMap,
    normalScale: new Vector2(0.35, 0.35),
    roughnessMap: atlas.marbleFloor.roughnessMap,
    roughness: 0.36,
    metalness: 0.04,
    clearcoat: tier === "low" ? 0.15 : 0.42,
    clearcoatRoughness: 0.24,
    reflectivity: 0.65,
  });

  const marbleAccent = new MeshStandardMaterial({
    color: "#1b4436",
    roughness: 0.26,
    metalness: 0.08,
  });

  const marbleColumn = new MeshPhysicalMaterial({
    map: atlas.marbleColumn.map,
    normalMap: atlas.marbleColumn.normalMap,
    normalScale: new Vector2(0.28, 0.28),
    roughnessMap: atlas.marbleColumn.roughnessMap,
    roughness: 0.34,
    metalness: 0.03,
    clearcoat: tier === "low" ? 0.1 : 0.32,
    clearcoatRoughness: 0.28,
  });

  const sandstoneWall = new MeshStandardMaterial({
    map: atlas.sandstone.map,
    normalMap: atlas.sandstone.normalMap,
    normalScale: new Vector2(0.7, 0.7),
    roughnessMap: atlas.sandstone.roughnessMap,
    roughness: 0.9,
    metalness: 0.02,
  });

  // Tekstur kloning dengan repeat proporsional untuk ExtrudeGeometry (UV dalam satuan meter dunia)
  const sandExtrudeMap = atlas.sandstone.map.clone();
  sandExtrudeMap.repeat.set(0.24, 0.24);
  sandExtrudeMap.needsUpdate = true;
  const sandExtrudeNormal = atlas.sandstone.normalMap.clone();
  sandExtrudeNormal.repeat.set(0.24, 0.24);
  sandExtrudeNormal.needsUpdate = true;
  const sandExtrudeRough = atlas.sandstone.roughnessMap.clone();
  sandExtrudeRough.repeat.set(0.24, 0.24);
  sandExtrudeRough.needsUpdate = true;

  const sandstoneExtrude = new MeshStandardMaterial({
    map: sandExtrudeMap,
    normalMap: sandExtrudeNormal,
    normalScale: new Vector2(0.62, 0.62),
    roughnessMap: sandExtrudeRough,
    roughness: 0.88,
    metalness: 0.02,
  });

  const sandstoneCarved = new MeshStandardMaterial({
    color: "#e2d4ba",
    map: sandExtrudeMap,
    normalMap: sandExtrudeNormal,
    normalScale: new Vector2(0.45, 0.45),
    roughnessMap: sandExtrudeRough,
    roughness: 0.84,
    metalness: 0.03,
  });

  const sandstoneDark = new MeshStandardMaterial({
    color: "#bfa782",
    map: sandExtrudeMap,
    normalMap: sandExtrudeNormal,
    normalScale: new Vector2(0.55, 0.55),
    roughness: 0.87,
    metalness: 0.02,
  });

  const reliefHorizMap = atlas.carvedRelief.map.clone();
  reliefHorizMap.repeat.set(5, 2);
  reliefHorizMap.needsUpdate = true;
  const reliefHorizNormal = atlas.carvedRelief.normalMap.clone();
  reliefHorizNormal.repeat.set(5, 2);
  reliefHorizNormal.needsUpdate = true;

  const sandstoneRelief = new MeshStandardMaterial({
    color: "#e6d8be",
    map: reliefHorizMap,
    normalMap: reliefHorizNormal,
    normalScale: new Vector2(0.95, 0.95),
    roughnessMap: atlas.carvedRelief.roughnessMap,
    roughness: 0.85,
    metalness: 0.02,
  });

  const reliefTallMap = atlas.carvedRelief.map.clone();
  reliefTallMap.repeat.set(1, 7);
  reliefTallMap.needsUpdate = true;
  const reliefTallNormal = atlas.carvedRelief.normalMap.clone();
  reliefTallNormal.repeat.set(1, 7);
  reliefTallNormal.needsUpdate = true;

  const sandstoneReliefTall = new MeshStandardMaterial({
    color: "#e6d8be",
    map: reliefTallMap,
    normalMap: reliefTallNormal,
    normalScale: new Vector2(0.95, 0.95),
    roughness: 0.85,
    metalness: 0.02,
  });

  const courtyardPaving = new MeshStandardMaterial({
    map: atlas.courtyardTravertine.map,
    normalMap: atlas.courtyardTravertine.normalMap,
    normalScale: new Vector2(0.45, 0.45),
    roughnessMap: atlas.courtyardTravertine.roughnessMap,
    roughness: 0.52,
    metalness: 0.04,
  });

  const courtyardTrim = new MeshStandardMaterial({
    color: "#8f7e65",
    map: sandExtrudeMap,
    roughness: 0.72,
    metalness: 0.04,
  });

  const carpet = new MeshStandardMaterial({
    map: atlas.carpet.map,
    normalMap: atlas.carpet.normalMap,
    normalScale: new Vector2(0.95, 0.95),
    roughnessMap: atlas.carpet.roughnessMap,
    roughness: 0.95,
    metalness: 0.0,
  });

  const carpetBorder = new MeshStandardMaterial({
    color: "#8c6d36",
    roughness: 0.88,
    metalness: 0.06,
  });

  const wood = new MeshStandardMaterial({
    map: atlas.wood.map,
    normalMap: atlas.wood.normalMap,
    normalScale: new Vector2(0.6, 0.6),
    roughnessMap: atlas.wood.roughnessMap,
    roughness: 0.56,
    metalness: 0.05,
  });

  const woodDark = new MeshStandardMaterial({
    color: "#4a2e1a",
    map: atlas.wood.map,
    normalMap: atlas.wood.normalMap,
    normalScale: new Vector2(0.65, 0.65),
    roughness: 0.6,
    metalness: 0.04,
  });

  const zellijDado = new MeshStandardMaterial({
    map: atlas.zellij.map,
    normalMap: atlas.zellij.normalMap,
    normalScale: new Vector2(0.65, 0.65),
    roughnessMap: atlas.zellij.roughnessMap,
    roughness: 0.42,
    metalness: 0.08,
  });

  // Tekstur Zellij proporsi persegi (3x2) khusus panel belakang Mihrab agar bintang 8 tidak tertekan
  const zellijMihrabMap = atlas.zellij.map.clone();
  zellijMihrabMap.repeat.set(3, 2);
  zellijMihrabMap.needsUpdate = true;
  const zellijMihrabNormal = atlas.zellij.normalMap.clone();
  zellijMihrabNormal.repeat.set(3, 2);
  zellijMihrabNormal.needsUpdate = true;

  const zellijMihrab = new MeshStandardMaterial({
    map: zellijMihrabMap,
    normalMap: zellijMihrabNormal,
    normalScale: new Vector2(0.6, 0.6),
    roughness: 0.38,
    metalness: 0.08,
  });

  const brass = new MeshStandardMaterial({
    map: atlas.brass.map,
    normalMap: atlas.brass.normalMap,
    normalScale: new Vector2(0.3, 0.3),
    roughnessMap: atlas.brass.roughnessMap,
    roughness: 0.34,
    metalness: 0.82,
  });

  const goldInlay = new MeshStandardMaterial({
    color: "#e0be70",
    emissive: "#574014",
    emissiveIntensity: 0.22,
    map: atlas.brass.map,
    roughness: 0.32,
    metalness: 0.68,
  });

  const domePlaster = new MeshStandardMaterial({
    color: "#e6dbc5",
    map: atlas.sandstone.map,
    normalMap: atlas.sandstone.normalMap,
    normalScale: new Vector2(0.35, 0.35),
    roughness: 0.85,
    metalness: 0.02,
    side: DoubleSide,
  });

  const windowLattice = new MeshStandardMaterial({
    color: "#6b543a",
    roughness: 0.66,
    metalness: 0.14,
  });

  const all = [
    marbleFloor,
    marbleAccent,
    marbleColumn,
    sandstoneWall,
    sandstoneExtrude,
    sandstoneCarved,
    sandstoneRelief,
    sandstoneReliefTall,
    sandstoneDark,
    courtyardPaving,
    courtyardTrim,
    carpet,
    carpetBorder,
    wood,
    woodDark,
    zellijDado,
    zellijMihrab,
    brass,
    goldInlay,
    domePlaster,
    windowLattice,
  ];

  const clonedTextures = [
    sandExtrudeMap,
    sandExtrudeNormal,
    sandExtrudeRough,
    zellijMihrabMap,
    zellijMihrabNormal,
    reliefHorizMap,
    reliefHorizNormal,
    reliefTallMap,
    reliefTallNormal,
  ];

  return {
    atlas,
    marbleFloor,
    marbleAccent,
    marbleColumn,
    sandstoneWall,
    sandstoneExtrude,
    sandstoneCarved,
    sandstoneRelief,
    sandstoneReliefTall,
    sandstoneDark,
    courtyardPaving,
    courtyardTrim,
    carpet,
    carpetBorder,
    wood,
    woodDark,
    zellijDado,
    zellijMihrab,
    brass,
    goldInlay,
    domePlaster,
    windowLattice,
    dispose: () => {
      for (const mat of all) mat.dispose();
      for (const tex of clonedTextures) tex.dispose();
      atlas.dispose();
    },
  };
}
