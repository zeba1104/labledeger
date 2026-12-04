/**
 * Station 3: Laboratory Bottle Assembly
 * - Separate 3D components on the workbench:
 *   1. Borosilicate Glass Body
 *   2. LAB-ID Sleeve Label
 *   3. Silicone O-Ring Seal
 *   4. Threaded Red Cap
 * - Drag each component in 3D onto the central assembly pedestal.
 * - Valid components snap magnetically into place with GSAP spring/helical feedback.
 */
import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import gsap from 'gsap';
import { LAB_COLORS, usePlaneDrag } from './labUtils';

const PEDESTAL = new THREE.Vector3(0, 0.22, 0);

const INITIAL_PARTS = {
  body: { x: -2.2, y: 0.22, z: 0.4, snapped: false, label: 'Glass Body', order: 0 },
  label: { x: -1.1, y: 0.9, z: -0.9, snapped: false, label: 'LAB-ID Sleeve', order: 1 },
  seal: { x: 1.3, y: 0.3, z: -0.7, snapped: false, label: 'Silicone O-Ring', order: 2 },
  cap: { x: 2.2, y: 0.35, z: 0.5, snapped: false, label: 'Threaded Cap', order: 3 },
};

const TARGET_OFFSETS = {
  body: new THREE.Vector3(0, 0.22, 0),
  label: new THREE.Vector3(0, 1.45, 0),
  seal: new THREE.Vector3(0, 2.72, 0),
  cap: new THREE.Vector3(0, 2.95, 0),
};

function DraggablePart({ id, part, canSnap, onSnap, onOrbitLock, onStatus }) {
  const { invalidate } = useThree();
  const groupRef = useRef();
  const pos = useRef(new THREE.Vector3(part.x, part.y, part.z));
  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const offset = useRef(new THREE.Vector3());

  const { startDrag } = usePlaneDrag({
    onOrbitLock,
    onStart: (pt) => {
      if (part.snapped) return;
      offset.current.copy(pos.current).sub(pt);
      onStatus?.(`Drag ${part.label} onto the center pedestal`);
    },
    onDrag: (pt) => {
      if (part.snapped) return;
      const next = pt.add(offset.current);
      pos.current.set(
        THREE.MathUtils.clamp(next.x, -3.2, 3.2),
        THREE.MathUtils.clamp(next.y, 0.2, 3.8),
        0
      );
      if (groupRef.current) {
        groupRef.current.position.copy(pos.current);
      }
      invalidate();
    },
    onEnd: () => {
      if (part.snapped) return;
      const target = TARGET_OFFSETS[id];
      const dist = pos.current.distanceTo(target);
      if (dist < 1.15 && canSnap) {
        gsap.to(pos.current, {
          x: target.x,
          y: target.y,
          z: target.z,
          duration: 0.45,
          ease: 'back.out(1.7)',
          onUpdate: () => {
            if (groupRef.current) groupRef.current.position.copy(pos.current);
            invalidate();
          },
          onComplete: () => onSnap(id),
        });
        if (id === 'cap' && groupRef.current) {
          gsap.to(groupRef.current.rotation, {
            y: Math.PI * 2,
            duration: 0.55,
            ease: 'power2.out',
          });
        }
      } else if (dist < 1.15 && !canSnap) {
        onStatus?.(`Assemble earlier component first before ${part.label}`);
      }
    },
  });

  // Sync reset position
  if (!part.snapped && groupRef.current && groupRef.current.position.distanceTo(pos.current) > 0.5) {
    pos.current.set(part.x, part.y, part.z);
    groupRef.current.position.copy(pos.current);
  }

  return (
    <group
      ref={groupRef}
      position={[part.x, part.y, part.z]}
      onPointerDown={(e) => {
        if (!part.snapped) startDrag(e, dragPlane);
      }}
      onPointerOver={() => {
        if (!part.snapped) document.body.style.cursor = 'grab';
      }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      {id === 'body' && (
        <group>
          <mesh position={[0, 1.32, 0]} castShadow>
            <cylinderGeometry args={[0.38, 0.38, 2.5, 32, 1, false]} />
            <meshPhysicalMaterial
              color="#e2e8f0"
              roughness={0.08}
              transmission={0.82}
              thickness={0.35}
              transparent
              opacity={0.75}
            />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <sphereGeometry args={[0.38, 28, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            <meshPhysicalMaterial color="#e2e8f0" roughness={0.08} transmission={0.82} transparent opacity={0.75} />
          </mesh>
        </group>
      )}

      {id === 'label' && (
        <mesh castShadow>
          <cylinderGeometry args={[0.4, 0.4, 0.72, 32, 1, true]} />
          <meshStandardMaterial color={LAB_COLORS.white} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
      )}

      {id === 'seal' && (
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.34, 0.05, 14, 32]} />
          <meshStandardMaterial color="#334155" roughness={0.65} />
        </mesh>
      )}

      {id === 'cap' && (
        <group>
          <mesh castShadow>
            <cylinderGeometry args={[0.42, 0.39, 0.36, 32]} />
            <meshStandardMaterial color={LAB_COLORS.red} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.44, 0.42, 0.08, 32]} />
            <meshStandardMaterial color={LAB_COLORS.redLight} roughness={0.28} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export default function AssemblyStation({ onOrbitLock, onStatus }) {
  const { invalidate } = useThree();
  const [parts, setParts] = useState(INITIAL_PARTS);
  const [resetKey, setResetKey] = useState(0);

  const assembledCount = Object.values(parts).filter((p) => p.snapped).length;
  const allDone = assembledCount === 4;

  const canSnap = (id) => {
    if (id === 'body') return true;
    if (id === 'label') return parts.body.snapped;
    if (id === 'seal') return parts.body.snapped;
    if (id === 'cap') return parts.body.snapped && parts.seal.snapped;
    return false;
  };

  const handleSnap = (id) => {
    setParts((prev) => ({
      ...prev,
      [id]: { ...prev[id], snapped: true },
    }));
    onStatus?.(`Snapped ${parts[id].label} (${assembledCount + 1}/4)`);
  };

  const handleReset = (e) => {
    e.stopPropagation();
    setParts(INITIAL_PARTS);
    setResetKey((k) => k + 1);
    onStatus?.('Parts separated — drag Glass Body to the center pedestal first');
    invalidate();
  };

  return (
    <group key={resetKey}>
      {/* Assembly Mat */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[7.8, 0.12, 3.6]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
      </mesh>

      {/* Center Pedestal */}
      <group position={[PEDESTAL.x, 0.11, PEDESTAL.z]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.62, 0.7, 0.2, 32]} />
          <meshStandardMaterial color={LAB_COLORS.navy} roughness={0.35} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.45, 0.56, 32]} />
          <meshBasicMaterial color={allDone ? LAB_COLORS.emerald : LAB_COLORS.red} />
        </mesh>
      </group>

      {Object.entries(parts).map(([id, part]) => (
        <DraggablePart
          key={id}
          id={id}
          part={part}
          canSnap={canSnap(id)}
          onSnap={handleSnap}
          onOrbitLock={onOrbitLock}
          onStatus={onStatus}
        />
      ))}

      <Html position={[0, 0.25, 1.55]} center>
        <div className="flex items-center gap-2 pointer-events-auto select-none">
          <span className="px-2.5 py-1 rounded-full bg-white/95 border border-slate-200 text-[11px] font-mono font-semibold text-slate-800 shadow-sm">
            {allDone ? 'Assembly Complete (4/4)' : `Assembled: ${assembledCount}/4`}
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-[11px] font-semibold hover:bg-red-600 transition-colors shadow-sm"
          >
            Disassemble
          </button>
        </div>
      </Html>

      <ContactShadows position={[0, 0.015, 0]} opacity={0.35} scale={8} blur={2} />
    </group>
  );
}
