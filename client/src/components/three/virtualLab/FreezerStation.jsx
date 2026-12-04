/**
 * Station 4: Interactive -80°C Cryogenic Freezer
 * - Drag the stainless handle horizontally in 3D (or click door) to swing open/close (0°..105°).
 * - Cold vapor mist particles spill out when the door opens.
 * - Two removable 3D cryo racks on interior shelves can be dragged out & pushed back in.
 */
import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import gsap from 'gsap';
import TubeModel from '../TubeModel';
import { getSoftParticleTexture, LAB_COLORS, usePlaneDrag } from './labUtils';

function ColdVapor({ openAmount }) {
  const pointsRef = useRef();
  const tex = useMemo(() => getSoftParticleTexture(), []);
  const count = 90;

  const { positions, velocities } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 1.9;
      pos[i * 3 + 1] = 0.6 + Math.random() * 2.5;
      pos[i * 3 + 2] = 0.6 + Math.random() * 1.1;
      vel[i * 3] = (Math.random() - 0.5) * 0.18;
      vel[i * 3 + 1] = 0.12 + Math.random() * 0.25;
      vel[i * 3 + 2] = 0.22 + Math.random() * 0.38;
    }
    return { positions: pos, velocities: vel };
  }, []);

  useFrame((_, delta) => {
    if (!pointsRef.current || openAmount < 0.1) return;
    const attr = pointsRef.current.geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      attr.array[i * 3] += velocities[i * 3] * delta;
      attr.array[i * 3 + 1] -= velocities[i * 3 + 1] * delta * 0.55; // cold air sinks slightly
      attr.array[i * 3 + 2] += velocities[i * 3 + 2] * delta;
      if (attr.array[i * 3 + 2] > 2.6 || attr.array[i * 3 + 1] < 0.1) {
        attr.array[i * 3] = (Math.random() - 0.5) * 1.7;
        attr.array[i * 3 + 1] = 0.8 + Math.random() * 2.2;
        attr.array[i * 3 + 2] = 0.65;
      }
    }
    attr.needsUpdate = true;
  });

  if (openAmount < 0.08) return null;

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        map={tex}
        size={0.55}
        transparent
        opacity={Math.min(0.55, openAmount * 0.55)}
        depthWrite={false}
        color="#e0f2fe"
      />
    </points>
  );
}

function RemovableRack({ yPos, label, tubes, doorOpen, onOrbitLock, onStatus }) {
  const { invalidate } = useThree();
  const rackRef = useRef();
  const zPos = useRef(0.15);
  const startZ = useRef(0.15);
  const dragStartPt = useRef(0);
  const horizPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -yPos), [yPos]);

  const { startDrag } = usePlaneDrag({
    onOrbitLock,
    onStart: (pt) => {
      if (doorOpen < 0.45) {
        onStatus?.('Open the freezer door wider before pulling out racks');
        return;
      }
      startZ.current = zPos.current;
      dragStartPt.current = pt.z;
      onStatus?.(`Dragging ${label} — pull forward to inspect or push back in`);
    },
    onDrag: (pt) => {
      if (doorOpen < 0.45) return;
      const dz = pt.z - dragStartPt.current;
      zPos.current = THREE.MathUtils.clamp(startZ.current + dz, 0.15, 2.35);
      if (rackRef.current) rackRef.current.position.z = zPos.current;
      invalidate();
    },
  });

  return (
    <group
      ref={rackRef}
      position={[0, yPos, 0.15]}
      onPointerDown={(e) => startDrag(e, horizPlane)}
      onPointerOver={() => { document.body.style.cursor = 'grab'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      {/* Rack Tray */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.14, 1.05]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.25} />
      </mesh>
      {/* Front Pull Handle */}
      <mesh position={[0, 0.04, 0.56]} castShadow>
        <boxGeometry args={[0.7, 0.08, 0.07]} />
        <meshStandardMaterial color={LAB_COLORS.red} roughness={0.3} />
      </mesh>
      {/* Cryo Tubes */}
      {tubes.map((t, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        return (
          <group key={t.id} position={[-0.45 + col * 0.45, 0.07, -0.22 + row * 0.44]} scale={0.34}>
            <TubeModel color={t.color} fill={0.75} label={t.id} interactive={false} />
          </group>
        );
      })}
    </group>
  );
}

export default function FreezerStation({ onOrbitLock, onStatus }) {
  const { invalidate } = useThree();
  const doorPivotRef = useRef();
  const [doorAngle, setDoorAngle] = useState(0.25); // radians (0 = closed, 1.85 = open)
  const angleRef = useRef(0.25);
  const startAngleRef = useRef(0.25);
  const dragStartX = useRef(0);

  const horizPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.7), []);

  const { startDrag } = usePlaneDrag({
    onOrbitLock,
    onStart: (pt) => {
      startAngleRef.current = angleRef.current;
      dragStartX.current = pt.x;
      onStatus?.('Drag door handle left/right to open or seal the -80°C chamber');
    },
    onDrag: (pt) => {
      const dx = dragStartX.current - pt.x;
      const next = THREE.MathUtils.clamp(startAngleRef.current + dx * 0.85, 0, 1.85);
      angleRef.current = next;
      setDoorAngle(next);
      if (doorPivotRef.current) doorPivotRef.current.rotation.y = -next;
      invalidate();
    },
  });

  const toggleDoor = (e) => {
    e.stopPropagation();
    const target = angleRef.current > 0.6 ? 0 : 1.55;
    gsap.to(angleRef, {
      current: target,
      duration: 0.65,
      ease: 'power2.out',
      onUpdate: () => {
        setDoorAngle(angleRef.current);
        if (doorPivotRef.current) doorPivotRef.current.rotation.y = -angleRef.current;
        invalidate();
      },
    });
  };

  const openRatio = doorAngle / 1.85;

  return (
    <group position={[0, 0, -0.4]}>
      {/* Floor */}
      <mesh position={[0, -0.05, 0.8]} receiveShadow>
        <boxGeometry args={[8.5, 0.1, 6.5]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
      </mesh>

      {/* Outer Insulated Freezer Cabinet */}
      <group position={[0, 1.75, 0]}>
        {/* Back, Left, Right, Top, Bottom walls */}
        <mesh position={[0, 0, -0.75]} castShadow receiveShadow>
          <boxGeometry args={[2.3, 3.5, 0.2]} />
          <meshStandardMaterial color={LAB_COLORS.white} roughness={0.35} />
        </mesh>
        <mesh position={[-1.05, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.2, 3.5, 1.5]} />
          <meshStandardMaterial color={LAB_COLORS.white} roughness={0.35} />
        </mesh>
        <mesh position={[1.05, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.2, 3.5, 1.5]} />
          <meshStandardMaterial color={LAB_COLORS.white} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.3, 0.2, 1.5]} />
          <meshStandardMaterial color={LAB_COLORS.navy} roughness={0.3} />
        </mesh>
        <mesh position={[0, -1.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.3, 0.2, 1.5]} />
          <meshStandardMaterial color={LAB_COLORS.navy} roughness={0.3} />
        </mesh>

        {/* Frosted Interior Chamber */}
        <mesh position={[0, 0, -0.1]}>
          <boxGeometry args={[1.85, 3.05, 1.1]} />
          <meshStandardMaterial color="#dbeafe" roughness={0.75} side={THREE.BackSide} />
        </mesh>

        {/* Interior Shelves */}
        <mesh position={[0, 0.4, 0]} receiveShadow>
          <boxGeometry args={[1.85, 0.06, 1.2]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.3} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.7, 0]} receiveShadow>
          <boxGeometry args={[1.85, 0.06, 1.2]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.3} roughness={0.35} />
        </mesh>
      </group>

      {/* Two Removable Cryo Racks */}
      <RemovableRack
        yPos={2.23}
        label="Upper Rack A"
        doorOpen={openRatio}
        onOrbitLock={onOrbitLock}
        onStatus={onStatus}
        tubes={[
          { id: 'CR-01', color: LAB_COLORS.red },
          { id: 'CR-02', color: LAB_COLORS.blue },
          { id: 'CR-03', color: LAB_COLORS.emerald },
          { id: 'CR-04', color: LAB_COLORS.amber },
          { id: 'CR-05', color: LAB_COLORS.violet },
          { id: 'CR-06', color: LAB_COLORS.red },
        ]}
      />
      <RemovableRack
        yPos={1.13}
        label="Lower Rack B"
        doorOpen={openRatio}
        onOrbitLock={onOrbitLock}
        onStatus={onStatus}
        tubes={[
          { id: 'CR-07', color: LAB_COLORS.blue },
          { id: 'CR-08', color: LAB_COLORS.emerald },
          { id: 'CR-09', color: LAB_COLORS.red },
          { id: 'CR-10', color: LAB_COLORS.violet },
          { id: 'CR-11', color: LAB_COLORS.amber },
          { id: 'CR-12', color: LAB_COLORS.blue },
        ]}
      />

      {/* Hinged Freezer Door (pivot on left edge [-1.15, 1.75, 0.75]) */}
      <group ref={doorPivotRef} position={[-1.15, 1.75, 0.75]} rotation={[0, -doorAngle, 0]}>
        <mesh
          position={[1.15, 0, 0.08]}
          castShadow
          onPointerDown={(e) => startDrag(e, horizPlane)}
          onPointerOver={() => { document.body.style.cursor = 'grab'; }}
          onPointerOut={() => { document.body.style.cursor = 'auto'; }}
        >
          <boxGeometry args={[2.3, 3.5, 0.16]} />
          <meshStandardMaterial color={LAB_COLORS.white} roughness={0.3} />
        </mesh>
        {/* Navy Accent Header & Digital -80°C Readout */}
        <mesh position={[1.15, 1.25, 0.17]}>
          <boxGeometry args={[2.0, 0.55, 0.02]} />
          <meshStandardMaterial color={LAB_COLORS.navy} roughness={0.35} />
        </mesh>
        <Html position={[1.15, 1.25, 0.2]} transform occlude>
          <div className="px-3 py-1 rounded bg-slate-950 text-cyan-300 font-mono text-xs font-bold border border-cyan-500/40 select-none">
            -80.0 °C · {openRatio > 0.1 ? 'OPEN' : 'SEALED'}
          </div>
        </Html>
        {/* Red Stainless Handle */}
        <mesh
          position={[2.05, 0, 0.24]}
          castShadow
          onPointerDown={(e) => startDrag(e, horizPlane)}
        >
          <boxGeometry args={[0.1, 0.95, 0.12]} />
          <meshStandardMaterial color={LAB_COLORS.red} roughness={0.25} metalness={0.3} />
        </mesh>
      </group>

      <ColdVapor openAmount={openRatio} />

      <Html position={[0, 0.25, 2.3]} center>
        <button
          type="button"
          onClick={toggleDoor}
          className="px-3 py-1.5 rounded-full bg-slate-900 hover:bg-red-600 text-white text-[11px] font-semibold shadow-md transition-colors pointer-events-auto"
        >
          {openRatio > 0.35 ? 'Close Freezer Door' : 'Open -80°C Door'}
        </button>
      </Html>

      <ContactShadows position={[0, 0.01, 0.6]} opacity={0.35} scale={9} blur={2.2} />
    </group>
  );
}
