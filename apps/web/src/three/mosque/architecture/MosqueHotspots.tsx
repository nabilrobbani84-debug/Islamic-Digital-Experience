import { useEffect, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { MathUtils, type Mesh } from "three";
import { useMosqueSimulator } from "@/stores/mosque-simulator";
import type { HotspotId, MosqueZone } from "../types";

interface InteractiveZone {
  id: HotspotId;
  zone: MosqueZone;
  position: [number, number, number];
  size: [number, number, number];
  ringPosition: [number, number, number];
  ringRadius: number;
}

const INTERACTIVE_ZONES: readonly InteractiveZone[] = [
  // Eksterior (pelataran & fasad)
  { id: "ext-portal", zone: "exterior", position: [0, 5.2, 20.0], size: [6.8, 9.6, 2.6], ringPosition: [0, 0.04, 21.8], ringRadius: 2.2 },
  { id: "ext-dome", zone: "exterior", position: [0, 19.6, 0], size: [15.5, 9.5, 15.5], ringPosition: [0, 16.5, 0], ringRadius: 7.7 },
  { id: "ext-minarets", zone: "exterior", position: [21.4, 18.0, 26.8], size: [5.5, 32.0, 5.5], ringPosition: [21.4, -0.52, 26.8], ringRadius: 3.1 },
  { id: "ext-pool", zone: "exterior", position: [0, -0.5, 41.25], size: [10.6, 0.7, 24.2], ringPosition: [0, -0.54, 41.25], ringRadius: 3.4 },
  { id: "ext-colonnade", zone: "exterior", position: [-20.4, 4.6, 38.0], size: [3.2, 9.5, 28.0], ringPosition: [-18.2, -0.54, 38.0], ringRadius: 2.0 },
  // Interior (aula sholat)
  { id: "mihrab", zone: "interior", position: [0, 3.6, -17.2], size: [4.8, 7.0, 1.5], ringPosition: [0, 0.08, -16.4], ringRadius: 1.8 },
  { id: "minbar", zone: "interior", position: [4.25, 2.2, -15.4], size: [2.2, 4.4, 3.8], ringPosition: [4.25, 0.08, -14.3], ringRadius: 1.15 },
  { id: "windows", zone: "interior", position: [13.7, 5.4, -3.0], size: [1.4, 6.4, 15.0], ringPosition: [13.2, 2.35, -3.0], ringRadius: 0.9 },
  { id: "chandeliers", zone: "interior", position: [0, 6.8, 0], size: [6.8, 2.8, 6.8], ringPosition: [0, 5.65, 0], ringRadius: 1.4 },
  { id: "carpet", zone: "interior", position: [-2.4, 0.16, 2.0], size: [6.5, 0.35, 6.5], ringPosition: [-2.4, 0.055, 2.0], ringRadius: 1.1 },
  { id: "entrance", zone: "interior", position: [0, 3.1, 17.3], size: [5.6, 6.0, 1.4], ringPosition: [0, 0.08, 16.4], ringRadius: 1.5 },
  { id: "qibla", zone: "interior", position: [0, 0.25, -3.8], size: [3.2, 0.45, 3.2], ringPosition: [0, 0.055, -3.8], ringRadius: 1.05 },
  { id: "dome", zone: "interior", position: [0, 17.5, 0], size: [11.0, 5.0, 11.0], ringPosition: [0, 13.0, 0], ringRadius: 3.2 },
];

function HotspotRing({ zone }: { zone: InteractiveZone }) {
  const selected = useMosqueSimulator((s) => s.selectedHotspot === zone.id);
  const hovered = useMosqueSimulator((s) => s.hoveredHotspot === zone.id);
  const ringRef = useRef<Mesh>(null);

  useFrame((state, delta) => {
    if (!ringRef.current) return;
    const d = Math.min(delta, 0.1);
    const active = selected || hovered;
    const mat = ringRef.current.material as import("three").MeshBasicMaterial;
    const targetOpacity = selected ? 0.58 : hovered ? 0.38 : 0.0;
    mat.opacity = MathUtils.damp(mat.opacity, targetOpacity, 7, d);
    const pulse = active ? 1 + Math.sin(state.clock.elapsedTime * 2.4) * 0.035 : 0.96;
    ringRef.current.scale.setScalar(MathUtils.damp(ringRef.current.scale.x, pulse, 6, d));
  });

  return (
    <mesh ref={ringRef} position={zone.ringPosition} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[zone.ringRadius * 0.88, zone.ringRadius, 40]} />
      <meshBasicMaterial color="#e8cfa0" transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/**
 * Volume interaktif transparan untuk elemen arsitektur Eksterior maupun Interior.
 * Hanya mengaktifkan hit volume zona saat ini agar raycast tetap akurat dan hemat CPU.
 */
export function MosqueHotspots() {
  const activeZone = useMosqueSimulator((s) => s.zone);
  const setSelected = useMosqueSimulator((s) => s.setSelectedHotspot);
  const setHovered = useMosqueSimulator((s) => s.setHoveredHotspot);
  const hovered = useMosqueSimulator((s) => s.hoveredHotspot);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.cursor = hovered ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hovered]);

  const handleClick = (id: HotspotId) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    const current = useMosqueSimulator.getState().selectedHotspot;
    setSelected(current === id ? null : id);
  };

  const visibleZones = INTERACTIVE_ZONES.filter((z) => z.zone === activeZone);

  return (
    <group name="mosque-hotspots">
      {visibleZones.map((zone) => (
        <group key={zone.id}>
          <mesh
            position={zone.position}
            onClick={handleClick(zone.id)}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHovered(zone.id);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              if (useMosqueSimulator.getState().hoveredHotspot === zone.id) setHovered(null);
            }}
            name={`hotspot-${zone.id}`}
          >
            <boxGeometry args={zone.size} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
          <HotspotRing zone={zone} />
        </group>
      ))}
    </group>
  );
}
