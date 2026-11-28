import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, DoubleSide, MathUtils, Object3D, type Group, type InstancedMesh } from "three";

interface QiblaOverlay3DProps {
  visible: boolean;
  /** Azimut kiblat dari utara sejati (0..360°), dihitung secara lokal dari koordinat lokasi. */
  bearing: number;
  animated: boolean;
}

const TICKS = 72;

/**
 * Visualisasi Kiblat 3D langsung di dalam aula masjid:
 * - Cincin kompas emas di pusat aula dengan 72 garis derajat instanced,
 * - Penunjuk Utara sejati yang diputar akurat berlawanan azimut kiblat (karena mihrab menghadap -Z),
 * - Garis panduan kiblat berpendar halus menuju Mihrab Utama & simbol Ka'bah tiga dimensi.
 */
export function QiblaOverlay3D({ visible, bearing, animated }: QiblaOverlay3DProps) {
  const rootRef = useRef<Group>(null);
  const ticksRef = useRef<InstancedMesh>(null);
  const northGroupRef = useRef<Group>(null);
  const kaabaRef = useRef<Group>(null);
  const opacityRef = useRef(0);

  const dummy = useMemo(() => new Object3D(), []);

  useEffect(() => {
    if (!ticksRef.current) return;
    for (let i = 0; i < TICKS; i++) {
      const a = (i / TICKS) * Math.PI * 2;
      const major = i % 9 === 0;
      dummy.position.set(Math.sin(a) * 2.55, 0.02, -Math.cos(a) * 2.55);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(major ? 1.8 : 1, 1, major ? 2.4 : 1);
      dummy.updateMatrix();
      ticksRef.current.setMatrixAt(i, dummy.matrix);
    }
    ticksRef.current.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  useFrame((state, delta) => {
    const d = Math.min(delta, 0.1);
    opacityRef.current = MathUtils.damp(opacityRef.current, visible ? 1 : 0, 5.5, d);

    if (rootRef.current) {
      rootRef.current.visible = opacityRef.current > 0.01;
      const scale = 0.92 + opacityRef.current * 0.08;
      rootRef.current.scale.set(scale, 1, scale);
    }

    // Jika mihrab di -Z menghadap arah `bearing` dari Utara, maka Utara sejati berada di sudut +bearing rad relatif terhadap -Z
    if (northGroupRef.current) {
      const targetRot = MathUtils.degToRad(bearing);
      northGroupRef.current.rotation.y = MathUtils.damp(northGroupRef.current.rotation.y, targetRot, 4.5, d);
    }

    if (kaabaRef.current && animated) {
      kaabaRef.current.position.y = 0.55 + Math.sin(state.clock.elapsedTime * 2.1) * 0.05;
    }
  });

  return (
    <group ref={rootRef} position={[0, 0.05, -2.5]} visible={visible} name="mosque-qibla-overlay-3d">
      {/* Cincin luar & cincin dalam kompas arsitektural */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.7, 2.84, 72]} />
        <meshBasicMaterial color="#e0be74" transparent opacity={0.78} side={DoubleSide} depthWrite={false} blending={AdditiveBlending} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.15, 2.22, 72]} />
        <meshBasicMaterial color="#c9a55b" transparent opacity={0.45} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
        <circleGeometry args={[2.7, 64]} />
        <meshBasicMaterial color="#0b2e23" transparent opacity={0.38} depthWrite={false} />
      </mesh>

      {/* 72 Skala Derajat Instanced */}
      <instancedMesh ref={ticksRef} args={[undefined, undefined, TICKS]}>
        <boxGeometry args={[0.022, 0.015, 0.12]} />
        <meshBasicMaterial color="#ecd6a4" transparent opacity={0.72} />
      </instancedMesh>

      {/* Penunjuk Arah Utara Sejati (berputar sesuai bearing lokasi) */}
      <group ref={northGroupRef}>
        <mesh position={[0, 0.03, -2.36]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.16, 0.42, 3]} />
          <meshStandardMaterial color="#c94a42" emissive="#a8322a" emissiveIntensity={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.02, -1.18]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.035, 2.1]} />
          <meshBasicMaterial color="#d4685e" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      </group>

      {/* Sumbu Kiblat menuju Mihrab (-Z) */}
      <mesh position={[0, 0.025, -7.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.16, 13.8]} />
        <meshBasicMaterial color="#e6c478" transparent opacity={0.52} depthWrite={false} blending={AdditiveBlending} />
      </mesh>
      {/* Ujung panah mengarah ke Mihrab */}
      <mesh position={[0, 0.04, -3.25]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.28, 0.65, 3]} />
        <meshStandardMaterial color="#e8c87e" emissive="#d6b05c" emissiveIntensity={0.85} metalness={0.7} roughness={0.25} />
      </mesh>

      {/* Miniatur Simbol Ka'bah di sepanjang garis Kiblat */}
      <group ref={kaabaRef} position={[0, 0.55, -2.5]}>
        <mesh>
          <boxGeometry args={[0.38, 0.44, 0.38]} />
          <meshStandardMaterial color="#141416" roughness={0.65} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.395, 0.055, 0.395]} />
          <meshStandardMaterial color="#dfbe72" emissive="#c49a45" emissiveIntensity={0.55} metalness={0.88} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}
