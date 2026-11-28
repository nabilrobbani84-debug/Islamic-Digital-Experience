import { useEffect, useMemo, useRef } from "react";
import { ExtrudeGeometry, Object3D, Shape, type InstancedMesh } from "three";
import type { MosqueMaterialLibrary } from "../materials";

interface ColumnsAndArchesProps {
  materials: MosqueMaterialLibrary;
  shadows: boolean;
  segments: number;
}

const COLUMN_Z = [-12, -6, 0, 6, 12] as const;
const NAVE_X = [-7.2, 7.2] as const;
const WALL_X = [-13.65, 13.65] as const;

/** Bentuk lengkung runcing (pointed Islamic arcade spandrel) dengan bentang `span` dan tinggi `totalHeight`. */
function createPointedArcadeGeometry(span: number, archHeight: number, totalHeight: number, depth: number): ExtrudeGeometry {
  const half = span / 2;
  const openHalf = half - 0.44;
  const springY = 0.25;

  const shape = new Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, totalHeight);
  shape.lineTo(half, totalHeight);
  shape.lineTo(half, 0);
  shape.lineTo(openHalf, 0);
  shape.lineTo(openHalf, springY);
  shape.quadraticCurveTo(openHalf, archHeight * 0.88, 0, archHeight);
  shape.quadraticCurveTo(-openHalf, archHeight * 0.88, -openHalf, springY);
  shape.lineTo(-openHalf, 0);
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Deretan pilar marmer instanced + lengkung arkade Islam longitudinal & melintang. */
export function ColumnsAndArches({ materials, shadows, segments }: ColumnsAndArchesProps) {
  const colSeg = Math.max(16, Math.floor(segments * 0.6));

  const columnPositions = useMemo(() => {
    const list: [number, number][] = [];
    for (const x of NAVE_X) {
      for (const z of COLUMN_Z) {
        list.push([x, z]);
      }
    }
    return list;
  }, []);

  const pilasterPositions = useMemo(() => {
    const list: [number, number][] = [];
    for (const x of WALL_X) {
      for (const z of COLUMN_Z) {
        list.push([x, z]);
      }
    }
    return list;
  }, []);

  const plinthRef = useRef<InstancedMesh>(null);
  const torusRef = useRef<InstancedMesh>(null);
  const shaftRef = useRef<InstancedMesh>(null);
  const collarRef = useRef<InstancedMesh>(null);
  const capitalLowerRef = useRef<InstancedMesh>(null);
  const capitalUpperRef = useRef<InstancedMesh>(null);
  const abacusRef = useRef<InstancedMesh>(null);

  useEffect(() => {
    const dummy = new Object3D();
    columnPositions.forEach(([x, z], i) => {
      const setAt = (mesh: InstancedMesh | null, y: number, rotY = 0) => {
        if (!mesh) return;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      };

      setAt(plinthRef.current, 0.24, Math.PI / 8);
      setAt(torusRef.current, 0.56);
      setAt(shaftRef.current, 4.14);
      setAt(collarRef.current, 7.64);
      setAt(capitalLowerRef.current, 7.9, Math.PI / 8);
      setAt(capitalUpperRef.current, 8.22, Math.PI / 8);
      setAt(abacusRef.current, 8.46);
    });

    for (const m of [
      plinthRef.current,
      torusRef.current,
      shaftRef.current,
      collarRef.current,
      capitalLowerRef.current,
      capitalUpperRef.current,
      abacusRef.current,
    ]) {
      if (m) m.instanceMatrix.needsUpdate = true;
    }
  }, [columnPositions]);

  const geometries = useMemo(() => {
    // Lengkung arkade longitudinal antar pilar (bentang 6.0 m)
    const longitudinalArch = createPointedArcadeGeometry(6.0, 2.85, 3.9, 0.72);
    // Lengkung melintang nave utama (bentang 14.4 m)
    const grandNaveArch = createPointedArcadeGeometry(14.4, 3.6, 4.2, 0.85);
    // Lengkung melintang lorong samping (bentang 6.5 m)
    const sideAisleArch = createPointedArcadeGeometry(6.5, 2.75, 3.9, 0.62);
    return { longitudinalArch, grandNaveArch, sideAisleArch };
  }, []);

  useEffect(() => {
    return () => {
      geometries.longitudinalArch.dispose();
      geometries.grandNaveArch.dispose();
      geometries.sideAisleArch.dispose();
    };
  }, [geometries]);

  const longitudinalCenters = [-15, -9, -3, 3, 9, 15];
  const grandArchZ = [-12, -6, 6, 12];

  return (
    <group name="columns-and-arches">
      {/* 10 Pilar Utama Nave (Instanced untuk draw call minimal) */}
      <instancedMesh ref={plinthRef} args={[undefined, undefined, columnPositions.length]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneDark}>
        <cylinderGeometry args={[0.62, 0.68, 0.48, 8]} />
      </instancedMesh>
      <instancedMesh ref={torusRef} args={[undefined, undefined, columnPositions.length]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved}>
        <cylinderGeometry args={[0.48, 0.57, 0.18, colSeg]} />
      </instancedMesh>
      <instancedMesh ref={shaftRef} args={[undefined, undefined, columnPositions.length]} castShadow={shadows} receiveShadow={shadows} material={materials.marbleColumn}>
        <cylinderGeometry args={[0.41, 0.46, 6.98, colSeg]} />
      </instancedMesh>
      <instancedMesh ref={collarRef} args={[undefined, undefined, columnPositions.length]} material={materials.brass}>
        <cylinderGeometry args={[0.46, 0.44, 0.14, colSeg]} />
      </instancedMesh>
      <instancedMesh ref={capitalLowerRef} args={[undefined, undefined, columnPositions.length]} castShadow={shadows} material={materials.sandstoneCarved}>
        <cylinderGeometry args={[0.58, 0.43, 0.36, 8]} />
      </instancedMesh>
      <instancedMesh ref={capitalUpperRef} args={[undefined, undefined, columnPositions.length]} castShadow={shadows} material={materials.sandstoneCarved}>
        <cylinderGeometry args={[0.72, 0.58, 0.3, 8]} />
      </instancedMesh>
      <instancedMesh ref={abacusRef} args={[undefined, undefined, columnPositions.length]} castShadow={shadows} material={materials.sandstoneDark}>
        <boxGeometry args={[1.26, 0.2, 1.26]} />
      </instancedMesh>

      {/* Pilaster Dinding Samping (menopang lengkung melintang lorong & memisahkan jendela) */}
      {pilasterPositions.map(([x, z]) => (
        <group key={`pilaster-${x}-${z}`} position={[x, 0, z]}>
          <mesh position={[0, 4.3, 0]} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneWall}>
            <boxGeometry args={[0.92, 8.6, 1.1]} />
          </mesh>
          <mesh position={[x > 0 ? -0.35 : 0.35, 8.45, 0]} material={materials.sandstoneCarved}>
            <boxGeometry args={[0.46, 0.32, 1.28]} />
          </mesh>
        </group>
      ))}

      {/* Deretan Lengkung Arkade Longitudinal di sepanjang X = -7.2 dan +7.2 */}
      {NAVE_X.map((x) =>
        longitudinalCenters.map((z) => (
          <group key={`long-arch-${x}-${z}`} position={[x, 8.55, z]} rotation={[0, Math.PI / 2, 0]}>
            <mesh geometry={geometries.longitudinalArch} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneExtrude} />
            {/* Medali roset geometris tipis pada spandrel */}
            <mesh position={[2.25, 2.7, 0.38]} material={materials.goldInlay}>
              <cylinderGeometry args={[0.24, 0.24, 0.05, 8]} />
            </mesh>
            <mesh position={[2.25, 2.7, -0.38]} material={materials.goldInlay}>
              <cylinderGeometry args={[0.24, 0.24, 0.05, 8]} />
            </mesh>
          </group>
        )),
      )}

      {/* Lengkung Agung Melintang Nave (menopang kubah tengah & memberi kedalaman perspektif dramatis) */}
      {grandArchZ.map((z) => (
        <group key={`nave-arch-${z}`} position={[0, 8.55, z]}>
          <mesh geometry={geometries.grandNaveArch} castShadow={shadows} receiveShadow={shadows} material={materials.sandstoneCarved} />
          {/* Lis emas dekoratif bawah lengkung */}
          <mesh position={[0, 4.18, 0.46]} material={materials.goldInlay}>
            <boxGeometry args={[14.2, 0.08, 0.06]} />
          </mesh>
          <mesh position={[0, 4.18, -0.46]} material={materials.goldInlay}>
            <boxGeometry args={[14.2, 0.08, 0.06]} />
          </mesh>
        </group>
      ))}

      {/* Lengkung Melintang Lorong Samping (menghubungkan pilar nave dengan dinding jendela) */}
      {[-10.42, 10.42].map((cx) =>
        COLUMN_Z.map((z) => (
          <mesh
            key={`aisle-arch-${cx}-${z}`}
            geometry={geometries.sideAisleArch}
            position={[cx, 8.55, z]}
            castShadow={shadows}
            receiveShadow={shadows}
            material={materials.sandstoneExtrude}
          />
        )),
      )}
    </group>
  );
}
