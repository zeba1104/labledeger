/**
 * Station 6: Sample Sorting Game
 * - 5 unsorted specimen tubes on the left intake tray.
 * - 5 matching color-coded storage zones on the right cryo rack.
 * - Drag any tube in 3D onto its matching zone; valid drop snaps it into place with GSAP.
 */
import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import gsap from 'gsap';
import TubeModel from '../TubeModel';
import { LAB_COLORS, usePlaneDrag } from './labUtils';

const ZONES = [
  { type: 'Blood', color: LAB_COLORS.red, pos: [1.6, 0.22, -1.35] },
  { type: 'DNA', color: LAB_COLORS.blue, pos: [1.6, 0.22, -0.45] },
  { type: 'Enzyme', color: LAB_COLORS.emerald, pos: [1.6, 0.22, 0.45] },
  { type: 'Serum', color: LAB_COLORS.amber, pos: [1.6, 0.22, 1.35] },
  { type: 'Tissue', color: LAB_COLORS.violet, pos: [2.65, 0.22, 0] },
];

const INITIAL_SAMPLES = [
  { id: 'SRT-1', type: 'Enzyme', color: LAB_COLORS.emerald, home: [-2.2, 0.22, -1.2] },
  { id: 'SRT-2', type: 'Blood', color: LAB_COLORS.red, home: [-2.2, 0.22, -0.4] },
  { id: 'SRT-3', type: 'Tissue', color: LAB_COLORS.violet, home: [-2.2, 0.22, 0.4] },
  { id: 'SRT-4', type: 'DNA', color: LAB_COLORS.blue, home: [-2.2, 0.22, 1.2] },
  { id: 'SRT-5', type: 'Serum', color: LAB_COLORS.amber, home: [-1.2, 0.22, 0] },
];

function SortableTube({ sample, sorted, onSorted, onOrbitLock, onStatus }) {
  const { invalidate } = useThree();
  const groupRef = useRef();
  const pos = useRef(new THREE.Vector3(...sample.home));
  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.65), []);
  const offset = useRef(new THREE.Vector3());

  const { startDrag } = usePlaneDrag({
    onOrbitLock,
    onStart: (pt) => {
      if (sorted) return;
      offset.current.copy(pos.current).sub(pt);
      pos.current.y = 0.65;
      onStatus?.(`Drag ${sample.type} tube (${sample.id}) to its matching ${sample.type} zone`);
    },
    onDrag: (pt) => {
      if (sorted) return;
      const next = pt.add(offset.current);
      pos.current.set(
        THREE.MathUtils.clamp(next.x, -3.2, 3.2),
        0.65,
        THREE.MathUtils.clamp(next.z, -2.0, 2.0)
      );
      if (groupRef.current) groupRef.current.position.copy(pos.current);
      invalidate();
    },
    onEnd: () => {
      if (sorted) return;
      const matchZone = ZONES.find((z) => z.type === sample.type);
      const dist = Math.hypot(pos.current.x - matchZone.pos[0], pos.current.z - matchZone.pos[2]);

      if (dist < 0.72) {
        gsap.to(pos.current, {
          x: matchZone.pos[0],
          y: matchZone.pos[1],
          z: matchZone.pos[2],
          duration: 0.4,
          ease: 'back.out(1.7)',
          onUpdate: () => {
            if (groupRef.current) groupRef.current.position.copy(pos.current);
            invalidate();
          },
          onComplete: () => onSorted(sample.id, sample.type),
        });
      } else {
        // Return to intake tray
        gsap.to(pos.current, {
          x: sample.home[0],
          y: sample.home[1],
          z: sample.home[2],
          duration: 0.45,
          ease: 'power2.out',
          onUpdate: () => {
            if (groupRef.current) groupRef.current.position.copy(pos.current);
            invalidate();
          },
        });
        onStatus?.(`Mismatch — drop ${sample.id} on the ${sample.type} ring`);
      }
    },
  });

  return (
    <group
      ref={groupRef}
      position={sample.home}
      scale={0.62}
      onPointerDown={(e) => { if (!sorted) startDrag(e, dragPlane); }}
      onPointerOver={() => { if (!sorted) document.body.style.cursor = 'grab'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <TubeModel color={sample.color} fill={0.78} label={sample.id} interactive={false} />
    </group>
  );
}

export default function SortingStation({ onOrbitLock, onStatus }) {
  const { invalidate } = useThree();
  const [sortedIds, setSortedIds] = useState([]);
  const [resetKey, setResetKey] = useState(0);

  const handleSorted = (id, type) => {
    setSortedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    onStatus?.(`Sorted ${id} into ${type} cryo zone!`);
  };

  const handleReset = (e) => {
    e.stopPropagation();
    setSortedIds([]);
    setResetKey((k) => k + 1);
    onStatus?.('Sorting tray reset — drag each tube into its matching color zone');
    invalidate();
  };

  return (
    <group key={resetKey}>
      {/* Bench */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[8.2, 0.12, 4.6]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
      </mesh>

      {/* Intake Tray (Left) */}
      <mesh position={[-1.75, 0.11, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.2, 3.3]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
      </mesh>

      {/* Storage Rack Base (Right) */}
      <mesh position={[2.0, 0.11, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 0.2, 3.5]} />
        <meshStandardMaterial color={LAB_COLORS.navy} roughness={0.4} />
      </mesh>

      {/* Color-Coded Target Zones */}
      {ZONES.map((z) => {
        const done = sortedIds.some((id) => INITIAL_SAMPLES.find((s) => s.id === id)?.type === z.type);
        return (
          <group key={z.type} position={z.pos}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
              <ringGeometry args={[0.26, 0.38, 28]} />
              <meshBasicMaterial color={z.color} />
            </mesh>
            <Html position={[0.55, 0.08, 0]} center>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold pointer-events-none select-none ${done ? 'bg-emerald-600 text-white' : 'bg-white/90 text-slate-800'}`}>
                {z.type}
              </span>
            </Html>
          </group>
        );
      })}

      {INITIAL_SAMPLES.map((s) => (
        <SortableTube
          key={s.id}
          sample={s}
          sorted={sortedIds.includes(s.id)}
          onSorted={handleSorted}
          onOrbitLock={onOrbitLock}
          onStatus={onStatus}
        />
      ))}

      <Html position={[0, 0.25, 1.9]} center>
        <div className="flex items-center gap-2 pointer-events-auto select-none">
          <span className="px-2.5 py-1 rounded-full bg-white/95 border border-slate-200 text-[11px] font-mono font-semibold text-slate-800 shadow-sm">
            {sortedIds.length === 5 ? 'All 5 Specimens Sorted!' : `Sorted: ${sortedIds.length}/5`}
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-[11px] font-semibold hover:bg-red-600 transition-colors shadow-sm"
          >
            Reset
          </button>
        </div>
      </Html>

      <ContactShadows position={[0, 0.015, 0]} opacity={0.35} scale={8.5} blur={2} />
    </group>
  );
}
